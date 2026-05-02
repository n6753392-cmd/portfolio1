// ===== CONFIG & STATE =====
const CONFIG = {
    colors: {
        bg: 0x050510,
        primary: 0x00d4ff,
        secondary: 0xb537f2,
        accent: 0x00f5d4,
        pink: 0xf72585,
        particles: 0xffffff
    },
    particleCount: 1500,
    sections: 5
};

const state = {
    currentSection: 0,
    targetSection: 0,
    isScrolling: false,
    mouseX: 0,
    mouseY: 0,
    targetMouseX: 0,
    targetMouseY: 0,
    audioPlaying: false
};

// ===== DOM ELEMENTS =====
const DOM = {
    loader: document.getElementById('loader'),
    loaderBar: document.getElementById('loaderBar'),
    cursorRing: document.getElementById('cursor-ring'),
    cursorCrosshair: document.getElementById('cursor-crosshair'),
    cursorDot: document.getElementById('cursor-dot'),
    canvas: document.getElementById('webgl-canvas'),
    navLinks: document.querySelectorAll('.nav-link'),
    sections: document.querySelectorAll('.section'),
    dots: document.querySelectorAll('.dot'),
    scrollProgress: document.querySelector('.progress-fill'),
    audioToggle: document.getElementById('audio-toggle'),
    contactForm: document.getElementById('contactForm')
};

// ===== LOADER =====
let loadProgress = 0;
const loadInterval = setInterval(() => {
    loadProgress += Math.random() * 15;
    if (loadProgress >= 100) {
        loadProgress = 100;
        clearInterval(loadInterval);
        setTimeout(initApp, 500);
    }
    DOM.loaderBar.style.width = `${loadProgress}%`;
}, 150);

function initApp() {
    DOM.loader.classList.add('hidden');
    initThreeJS();
    initScroll();
    initCursor();
    initInteractions();
    
    // Initial animations
    gsap.to(DOM.sections[0], { opacity: 1, visibility: 'visible', y: 0, duration: 1, delay: 0.5 });
}

// ===== THREE.JS SETUP =====
let scene, camera, renderer, particles, meshes = [], pointLights = [];
const Z_SPACING = 60; // Distance between sections on Z-axis

function initThreeJS() {
    // Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(CONFIG.colors.bg, 0.005);

    // Camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0, 10); // Start slightly back

    // Renderer
    renderer = new THREE.WebGLRenderer({ canvas: DOM.canvas, alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Deep Starfield (Particles)
    const particleGeometry = new THREE.BufferGeometry();
    const particleMaterial = new THREE.PointsMaterial({
        color: CONFIG.colors.particles,
        size: 0.15,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending
    });

    // Spread particles across a huge Z distance
    const totalZLength = CONFIG.sections * Z_SPACING + 100; 
    const positions = new Float32Array(CONFIG.particleCount * 2 * 3); // Double particles for deep space
    for (let i = 0; i < CONFIG.particleCount * 2 * 3; i+=3) {
        positions[i] = (Math.random() - 0.5) * 200; // X
        positions[i+1] = (Math.random() - 0.5) * 200; // Y
        positions[i+2] = Math.random() * -totalZLength + 50; // Z (deep into screen)
    }
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    // Procedural Planets
    const planetGeos = [
        new THREE.SphereGeometry(6, 64, 64),  // Landing - Home Planet
        new THREE.SphereGeometry(4, 32, 32),  // About - Tech Moon
        new THREE.TorusGeometry(8, 0.5, 16, 100), // Projects - Orbital Ring
        new THREE.IcosahedronGeometry(5, 1),  // Skills - Crystal Core
        new THREE.SphereGeometry(7, 32, 32)   // Contact - Gas Giant
    ];

    const colors = [CONFIG.colors.primary, CONFIG.colors.secondary, CONFIG.colors.accent, CONFIG.colors.primary, CONFIG.colors.pink || 0xf72585];

    planetGeos.forEach((geo, index) => {
        // Advanced Material
        const material = new THREE.MeshStandardMaterial({
            color: 0x111122,
            emissive: colors[index],
            emissiveIntensity: 0.4,
            roughness: 0.6,
            metalness: 0.8,
            wireframe: index === 3 // Make skills crystal a wireframe
        });
        
        const mesh = new THREE.Mesh(geo, material);
        
        // Position them deep into the Z-axis based on section
        mesh.position.z = -index * Z_SPACING; 
        
        // Offset X and Y to not block the center text
        mesh.position.x = (index % 2 === 0 ? 1 : -1) * (12 + Math.random() * 5);
        mesh.position.y = (Math.random() - 0.5) * 10;
        
        // Add a glowing atmosphere aura using a slightly larger sphere with additive blending
        if(index !== 2 && index !== 3) {
            const auraGeo = new THREE.SphereGeometry(geo.parameters.radius * 1.15, 32, 32);
            const auraMat = new THREE.MeshBasicMaterial({
                color: colors[index],
                transparent: true,
                opacity: 0.15,
                blending: THREE.AdditiveBlending,
                side: THREE.BackSide
            });
            const aura = new THREE.Mesh(auraGeo, auraMat);
            mesh.add(aura);
        }

        meshes.push(mesh);
        scene.add(mesh);

        // Add a local colored light to each planet
        const pLight = new THREE.PointLight(colors[index], 2, 50);
        pLight.position.copy(mesh.position);
        pLight.position.x += 5;
        pLight.position.z += 5;
        pointLights.push(pLight);
        scene.add(pLight);
    });

    // Asteroid Field around Projects (Index 2)
    const astGeo = new THREE.DodecahedronGeometry(0.5, 0);
    const astMat = new THREE.MeshStandardMaterial({ color: 0x444455, roughness: 0.9 });
    for(let i=0; i<50; i++) {
        const asteroid = new THREE.Mesh(astGeo, astMat);
        asteroid.position.set(
            (Math.random() - 0.5) * 40,
            (Math.random() - 0.5) * 40,
            -2 * Z_SPACING + (Math.random() - 0.5) * 30
        );
        asteroid.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, 0);
        // Tag as asteroid to animate differently
        asteroid.userData.isAsteroid = true;
        asteroid.userData.rotSpeed = Math.random() * 0.05;
        meshes.push(asteroid);
        scene.add(asteroid);
    }

    // Global Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
    scene.add(ambientLight);

    // Resize Handler
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Mouse Move for Parallax
    window.addEventListener('mousemove', (e) => {
        state.targetMouseX = (e.clientX / window.innerWidth) * 2 - 1;
        state.targetMouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    animateThreeJS();
}

const clock = new THREE.Clock();

function animateThreeJS() {
    requestAnimationFrame(animateThreeJS);
    const elapsedTime = clock.getElapsedTime();

    // Smooth Mouse Interpolation
    state.mouseX += (state.targetMouseX - state.mouseX) * 0.05;
    state.mouseY += (state.targetMouseY - state.mouseY) * 0.05;

    // Deep Camera Flight Parallax
    // Look around based on mouse
    camera.rotation.y = -state.mouseX * 0.1;
    camera.rotation.x = state.mouseY * 0.1;
    
    // Smooth camera Z-axis flight interpolation
    const targetZ = -state.targetSection * Z_SPACING + 10;
    camera.position.z += (targetZ - camera.position.z) * 0.05;
    
    // Add slight sway
    camera.position.x = Math.sin(elapsedTime * 0.5) * 2 + state.mouseX * 3;
    camera.position.y = Math.cos(elapsedTime * 0.3) * 2 + state.mouseY * 3;

    // Starfield Warp Animation
    particles.rotation.z = elapsedTime * 0.05;
    
    // Move particles forward towards camera to simulate flight
    const positions = particles.geometry.attributes.position.array;
    for(let i=2; i < positions.length; i+=3) {
        positions[i] += 0.2; // Speed of stars
        // Reset stars that fly past the camera to deep space
        if(positions[i] > camera.position.z + 20) {
            positions[i] = camera.position.z - (CONFIG.sections * Z_SPACING + 100);
        }
    }
    particles.geometry.attributes.position.needsUpdate = true;

    // Meshes Animation
    meshes.forEach((mesh, index) => {
        if(mesh.userData.isAsteroid) {
            mesh.rotation.x += mesh.userData.rotSpeed;
            mesh.rotation.y += mesh.userData.rotSpeed;
        } else {
            mesh.rotation.y = elapsedTime * 0.1 + index;
            mesh.rotation.z = Math.sin(elapsedTime * 0.5 + index) * 0.1;
            // Float effect on Y
            mesh.position.y += Math.sin(elapsedTime * 1.5 + index) * 0.01;
        }
    });

    renderer.render(scene, camera);
}

// ===== SCROLL & NAVIGATION =====
function initScroll() {
    window.addEventListener('wheel', (e) => {
        if (state.isScrolling) return;
        
        if (e.deltaY > 0 && state.currentSection < CONFIG.sections - 1) {
            goToSection(state.currentSection + 1);
        } else if (e.deltaY < 0 && state.currentSection > 0) {
            goToSection(state.currentSection - 1);
        }
    }, { passive: false });

    // Touch support
    let touchStartY = 0;
    window.addEventListener('touchstart', e => touchStartY = e.touches[0].clientY, { passive: true });
    window.addEventListener('touchend', e => {
        if (state.isScrolling) return;
        const touchEndY = e.changedTouches[0].clientY;
        const diff = touchStartY - touchEndY;
        
        if (diff > 50 && state.currentSection < CONFIG.sections - 1) goToSection(state.currentSection + 1);
        else if (diff < -50 && state.currentSection > 0) goToSection(state.currentSection - 1);
    }, { passive: true });

    // Nav Links
    DOM.navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const target = parseInt(link.getAttribute('data-section'));
            goToSection(target);
        });
    });

    // Dots
    DOM.dots.forEach(dot => {
        dot.addEventListener('click', () => {
            const target = parseInt(dot.getAttribute('data-section'));
            goToSection(target);
        });
    });
}

function goToSection(index) {
    if (index === state.currentSection || state.isScrolling) return;
    
    state.isScrolling = true;
    state.targetSection = index;

    // Update UI
    DOM.navLinks.forEach(l => l.classList.remove('active'));
    DOM.navLinks[index]?.classList.add('active');
    
    DOM.dots.forEach(d => d.classList.remove('active'));
    DOM.dots[index]?.classList.add('active');

    // Update Progress Bar
    DOM.scrollProgress.style.width = `${(index / (CONFIG.sections - 1)) * 100}%`;

    // Hide Current
    gsap.to(DOM.sections[state.currentSection], { 
        opacity: 0, 
        scale: index > state.currentSection ? 1.5 : 0.8, // Fly past or shrink back
        duration: 0.6,
        onComplete: () => {
            DOM.sections[state.currentSection].classList.remove('active');
            // Reset scale for later
            gsap.set(DOM.sections[state.currentSection], { scale: 1 });
            
            // Show New
            state.currentSection = index;
            DOM.sections[state.currentSection].classList.add('active');
            gsap.fromTo(DOM.sections[state.currentSection], 
                { opacity: 0, scale: index > state.currentSection ? 0.8 : 1.5 },
                { opacity: 1, scale: 1, duration: 0.8, ease: "power2.out", onComplete: () => state.isScrolling = false }
            );
        }
    });
}

// ===== CURSOR =====
function initCursor() {
    if (window.innerWidth <= 768) return;

    window.addEventListener('mousemove', e => {
        // Dot follows instantly
        DOM.cursorDot.style.left = `${e.clientX}px`;
        DOM.cursorDot.style.top = `${e.clientY}px`;
        
        // Ring and crosshair follow with slight delay
        gsap.to([DOM.cursorRing, DOM.cursorCrosshair], {
            x: e.clientX,
            y: e.clientY,
            duration: 0.15,
            ease: "power2.out"
        });
    });

    // Click Ripple Effect
    window.addEventListener('mousedown', (e) => {
        const ripple = document.createElement('div');
        ripple.classList.add('cursor-ripple');
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        document.body.appendChild(ripple);
        
        setTimeout(() => ripple.remove(), 600);
    });

    // Hover effects
    const interactables = document.querySelectorAll('a, button, .project-card, .about-card, .skill-node, input, textarea');
    interactables.forEach(el => {
        el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
        el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
    });
}

// ===== INTERACTIONS =====
function initInteractions() {
    // Explore Button
    document.getElementById('explore-btn')?.addEventListener('click', () => {
        goToSection(1);
    });

    // 3D Tilt Effect for About Cards
    const tiltCards = document.querySelectorAll('[data-tilt]');
    tiltCards.forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            const rotateX = ((y - centerY) / centerY) * -10;
            const rotateY = ((x - centerX) / centerX) * 10;
            
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
        });
    });

    // Skills Detail Panel Logic
    const placeholder = document.getElementById('detailPlaceholder');
    const content = document.getElementById('detailContent');
    const dTitle = document.getElementById('detailTitle');
    const dLevel = document.getElementById('detailPercentage');
    const dBar = document.getElementById('detailBar');
    const dDesc = document.getElementById('detailDesc');

    document.querySelectorAll('.skill-node').forEach(node => {
        node.addEventListener('mouseenter', (e) => {
            // Hide placeholder, show content
            placeholder.style.display = 'none';
            content.classList.remove('hidden');

            // Populate data
            const title = node.getAttribute('data-skill');
            const level = node.getAttribute('data-level');
            const desc = node.getAttribute('data-desc');

            dTitle.textContent = title;
            dDesc.textContent = desc;
            
            // Animate level counter
            let start = 0;
            const end = parseInt(level);
            const duration = 1000;
            const stepTime = Math.abs(Math.floor(duration / end));
            
            const timer = setInterval(() => {
                start += 1;
                dLevel.textContent = start;
                if (start === end) clearInterval(timer);
            }, stepTime);

            // Animate progress bar
            dBar.style.width = '0%';
            setTimeout(() => {
                dBar.style.width = `${level}%`;
            }, 50);
        });

        node.addEventListener('mouseleave', () => {
            // Optional: Revert to placeholder when mouse leaves, 
            // or keep it showing the last hovered skill.
            // Keeping it showing is usually better for UX so they can read it.
        });
    });

    // Advanced Contact Form Fake Submit
    DOM.contactForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const btn = document.getElementById('submitBtn');
        const btnText = btn.querySelector('.btn-text');
        
        btnText.textContent = 'TRANSMITTING...';
        btn.disabled = true;
        btn.style.borderColor = 'var(--neon-purple)';
        btn.style.color = 'var(--neon-purple)';
        
        // Simulate varying latency on the readout
        const latencyVal = document.getElementById('latency-val');
        let lInterval = setInterval(() => {
            if(latencyVal) latencyVal.textContent = Math.floor(Math.random() * 50 + 10) + 'ms';
        }, 100);
        
        setTimeout(() => {
            clearInterval(lInterval);
            if(latencyVal) latencyVal.textContent = '0ms (DISCONNECTED)';
            
            DOM.contactForm.style.display = 'none';
            document.querySelector('.form-title').style.display = 'none';
            const sentMsg = document.getElementById('formSent');
            sentMsg.classList.add('show');
        }, 2000);
    });

    // Audio Toggle
    const audio = new Audio(); 
    // audio.src = 'path_to_ambient_sound.mp3'; // Optional ambient sound
    // audio.loop = true;

    DOM.audioToggle?.addEventListener('click', () => {
        state.audioPlaying = !state.audioPlaying;
        const icon = DOM.audioToggle.querySelector('.audio-icon');
        
        if (state.audioPlaying) {
            icon.textContent = '🔊';
            DOM.audioToggle.style.borderColor = 'var(--neon-cyan)';
            // audio.play().catch(e => console.log("Audio play failed", e));
        } else {
            icon.textContent = '🔇';
            DOM.audioToggle.style.borderColor = 'var(--glass-border)';
            // audio.pause();
        }
    });
}
