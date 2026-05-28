/**
 * app.js - Orquestador principal de la aplicación.
 * Conecta los eventos del DOM, maneja los estados de interactividad del mouse
 * y corre el bucle de animación a 60 FPS tanto para 2D como para 3D.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Instanciar motor físico y renderizador
    const canvas = document.getElementById('sim-canvas');
    const physics = new PhysicsEngine();
    const renderer = new CanvasRenderer(canvas, physics);

    // Estados de interacción del usuario
    let width = 0;
    let height = 0;
    let draggingBody = null;
    let dragOffset = { x: 0, y: 0 };
    let lastMousePos = { x: 0, y: 0 };
    let launchStart = null;
    let launchCurrent = null;

    // Estados de rotación de cámara en 3D
    let isRotatingCamera = false;
    let startCameraAngleX = 0;
    let startCameraAngleY = 0;
    let startMousePos = { x: 0, y: 0 };

    // Elementos del DOM para controles
    const sliderG = document.getElementById('slider-g');
    const valG = document.getElementById('val-g');
    const sliderDt = document.getElementById('slider-dt');
    const valDt = document.getElementById('val-dt');
    
    const sliderM1 = document.getElementById('slider-m1');
    const valM1 = document.getElementById('val-m1');
    const sliderM2 = document.getElementById('slider-m2');
    const valM2 = document.getElementById('val-m2');
    const sliderM3 = document.getElementById('slider-m3');
    const valM3 = document.getElementById('val-m3');

    // Nuevos controles de vista 2D/3D
    const btnView2d = document.getElementById('btn-view-2d');
    const btnView3d = document.getElementById('btn-view-3d');
    const groupMouseMode = document.getElementById('group-mouse-mode');
    const chkMouseRotate = document.getElementById('chk-mouse-rotate');
    const groupChkDiscrete = document.getElementById('group-chk-discrete');
    const groupResolution = document.getElementById('group-resolution');

    const chkDiscrete = document.getElementById('chk-discrete');
    const chkVectors = document.getElementById('chk-vectors');
    const chkTrails = document.getElementById('chk-trails');
    const sliderResolution = document.getElementById('slider-resolution');
    const valResolution = document.getElementById('val-resolution');

    const presetButtons = document.querySelectorAll('.btn-preset');
    const paletteButtons = document.querySelectorAll('.btn-palette');
    const btnClearParticles = document.getElementById('btn-clear-particles');
    const btnResetBodies = document.getElementById('btn-reset-bodies');
    const toast = document.getElementById('toast');

    // Inicializar el tamaño del canvas
    function handleResize() {
        const size = renderer.resize();
        width = size.width;
        height = size.height;
    }
    window.addEventListener('resize', handleResize);
    handleResize();

    // Configurar tema inicial en el body
    document.body.className = 'theme-cosmos';

    // Mostrar mensaje Toast informativo
    function showToast(message) {
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, 2200);
    }

    // ==========================================
    // DEFINICIÓN DE PRESETS (CONFIGURACIONES DE MUESTRA)
    // ==========================================
    const presets = {
        whiteboard: {
            G: 1.0,
            dt: 0.03,
            masses: [400, 300, 200],
            positions: [
                { x: 0.35, y: 0.58 }, // M1 (Abajo izquierda)
                { x: 0.65, y: 0.42 }, // M2 (Al medio derecha)
                { x: 0.48, y: 0.28 }  // M3 (Arriba centro)
            ],
            palette: 'whiteboard',
            discrete: true
        },
        lagrange: {
            G: 1.2,
            dt: 0.03,
            masses: [400, 400, 400],
            positions: [
                // Triángulo equilátero perfecto alrededor del centro
                { x: 0.5, y: 0.25 },
                { x: 0.32, y: 0.62 },
                { x: 0.68, y: 0.62 }
            ],
            palette: 'cosmos',
            discrete: true
        },
        chaotic: {
            G: 1.5,
            dt: 0.02,
            masses: [800, 200, 50],
            positions: [
                { x: 0.38, y: 0.5 },
                { x: 0.62, y: 0.45 },
                { x: 0.52, y: 0.32 }
            ],
            palette: 'magma',
            discrete: false
        },
        binary_dance: {
            G: 1.0,
            dt: 0.03,
            masses: [600, 600, 60],
            positions: [
                { x: 0.42, y: 0.5 }, // Binario izquierdo
                { x: 0.58, y: 0.5 }, // Binario derecho
                { x: 0.5, y: 0.22 }  // Tercer cuerpo perturbador
            ],
            palette: 'cyberpunk',
            discrete: true
        }
    };

    /**
     * Carga una configuración física en los controles de la UI y el motor.
     */
    function loadPreset(presetKey) {
        const config = presets[presetKey];
        if (!config) return;

        // Actualizar Física
        physics.G = config.G;
        physics.dt = config.dt;
        
        // Cargar Masas y Posicionar en base a fracción de la pantalla actual
        const bodies = [
            { id: 1, mass: config.masses[0], x: width * config.positions[0].x, y: height * config.positions[0].y },
            { id: 2, mass: config.masses[1], x: width * config.positions[1].x, y: height * config.positions[1].y },
            { id: 3, mass: config.masses[2], x: width * config.positions[2].x, y: height * config.positions[2].y }
        ];
        physics.setBodies(bodies);

        // Limpiar partículas antiguas
        physics.clearParticles();

        // Actualizar controles deslizantes en pantalla
        sliderG.value = config.G;
        valG.textContent = config.G.toFixed(1);
        sliderDt.value = config.dt;
        valDt.textContent = config.dt.toFixed(2);

        sliderM1.value = config.masses[0];
        valM1.textContent = config.masses[0];
        sliderM2.value = config.masses[1];
        valM2.textContent = config.masses[1];
        sliderM3.value = config.masses[2];
        valM3.textContent = config.masses[2];

        // Actualizar visualizaciones
        chkDiscrete.checked = config.discrete;
        renderer.drawDiscrete = config.discrete;

        // Cargar paleta asignada al preset
        changePalette(config.palette);

        // Resaltar botón activo en la UI
        presetButtons.forEach(btn => {
            if (btn.getAttribute('data-preset') === presetKey) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        showToast(`Preset "${presetKey.toUpperCase()}" cargado exitosamente`);
    }

    /**
     * Cambia la paleta de colores y actualiza la clase CSS del cuerpo.
     */
    function changePalette(paletteName) {
        renderer.activePaletteName = paletteName;
        document.body.className = `theme-${paletteName}`;

        paletteButtons.forEach(btn => {
            if (btn.getAttribute('data-palette') === paletteName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        updateLegend();
    }

    /**
     * Rellena la leyenda de colores de forma dinámica según la paleta y física.
     */
    function updateLegend() {
        const legendDiv = document.getElementById('dynamic-legend');
        if (!legendDiv) return;

        const palette = renderer.getPalette();
        const ranges = palette.ranges;

        const descriptions = [
            "Espacio profundo (Gravedad casi nula)",
            "Gravedad débil (Atracción lejana)",
            "Gravedad moderada (Órbitas externas)",
            "Región activa (Órbitas estables)",
            "Gravedad fuerte (Atracción intensa)",
            "Zona crítica (Efecto honda / aceleración)",
            "Núcleo / Singularidad (Gravedad extrema)"
        ];

        let html = '';
        ranges.forEach((range, idx) => {
            const color = range.color;
            const rgbStr = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
            
            let rangeText = '';
            if (idx === 0) {
                rangeText = `< 0.70`;
            } else if (range.max === Infinity) {
                rangeText = `> 4.70`;
            } else {
                const prevMax = ranges[idx - 1].max;
                rangeText = `${prevMax.toFixed(2)} - ${range.max.toFixed(2)}`;
            }

            const borderStyle = renderer.activePaletteName === 'whiteboard' ? 'border: 1px solid rgba(0,0,0,0.1);' : '';

            html += `
                <div class="legend-item">
                    <span class="legend-color-box" style="background-color: ${rgbStr}; ${borderStyle}"></span>
                    <div class="legend-info">
                        <span class="legend-range">${rangeText}</span>
                        <span class="legend-desc">${descriptions[idx]}</span>
                    </div>
                </div>
            `;
        });

        legendDiv.innerHTML = html;
    }

    // ==========================================
    // ENLACE DE EVENTOS DE INTERFAZ DE USUARIO (UI)
    // ==========================================
    sliderG.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        physics.G = val;
        valG.textContent = val.toFixed(1);
    });

    sliderDt.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        physics.dt = val;
        valDt.textContent = val.toFixed(2);
    });

    // Controladores individuales para sliders de masas
    sliderM1.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        if (physics.bodies[0]) physics.bodies[0].mass = val;
        valM1.textContent = val;
    });
    sliderM2.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        if (physics.bodies[1]) physics.bodies[1].mass = val;
        valM2.textContent = val;
    });
    sliderM3.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        if (physics.bodies[2]) physics.bodies[2].mass = val;
        valM3.textContent = val;
    });

    // Controlador para selectores de Modo de Vista (2D / 3D)
    btnView2d.addEventListener('click', () => {
        renderer.viewMode = '2d';
        btnView2d.classList.add('active');
        btnView3d.classList.remove('active');
        groupMouseMode.classList.add('hidden');
        groupChkDiscrete.classList.remove('hidden');
        groupResolution.classList.remove('hidden');
        showToast("Visualización en 2D Plano cargada");
    });

    btnView3d.addEventListener('click', () => {
        renderer.viewMode = '3d';
        btnView3d.classList.add('active');
        btnView2d.classList.remove('active');
        groupMouseMode.classList.remove('hidden');
        groupChkDiscrete.classList.add('hidden');
        groupResolution.classList.add('hidden');
        showToast("Visualización en 3D (Pozo de Einstein) cargada");
    });

    // Conmutadores
    chkDiscrete.addEventListener('change', (e) => {
        renderer.drawDiscrete = e.target.checked;
    });

    chkVectors.addEventListener('change', (e) => {
        renderer.drawVectors = e.target.checked;
    });

    chkTrails.addEventListener('change', (e) => {
        renderer.drawTrails = e.target.checked;
    });

    sliderResolution.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        let label = "Media";
        
        if (val === 1) {
            renderer.resolutionStep = 1;
            label = "Alta (Pixel Perfect)";
        } else if (val === 2) {
            renderer.resolutionStep = 2;
            label = "Media (Estándar)";
        } else if (val === 3) {
            renderer.resolutionStep = 4;
            label = "Baja (Rápida)";
        } else if (val === 4) {
            renderer.resolutionStep = 8;
            label = "Muy Baja (Fluida)";
        }
        valResolution.textContent = label;
    });

    // Presets & Palettes
    presetButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const presetKey = btn.getAttribute('data-preset');
            loadPreset(presetKey);
        });
    });

    paletteButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const paletteName = btn.getAttribute('data-palette');
            changePalette(paletteName);
        });
    });

    // Botones de acción directos
    btnClearParticles.addEventListener('click', () => {
        physics.clearParticles();
        showToast("Órbitas y partículas eliminadas");
    });

    btnResetBodies.addEventListener('click', () => {
        // Recargar el preset activo para posicionar en el centro
        const activePreset = document.querySelector('.btn-preset.active');
        if (activePreset) {
            loadPreset(activePreset.getAttribute('data-preset'));
        } else {
            loadPreset('whiteboard');
        }
    });

    // ==========================================
    // EVENTOS DE INTERACCIÓN MOUSE / TOUCH
    // ==========================================
    function getMousePos(e) {
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    }

    canvas.addEventListener('mousedown', handleStart);
    canvas.addEventListener('touchstart', handleStart, { passive: true });

    function handleStart(e) {
        const pos = getMousePos(e);
        lastMousePos = pos;
        
        // 1. Comprobar si se hace clic cerca del centro físico proyectado de una de las masas grandes
        let foundBody = null;
        for (let body of physics.bodies) {
            let posX = body.x;
            let posY = body.y;

            // En 3D, calcular la posición de click en función de su proyección 3D en pantalla
            if (renderer.viewMode === '3d') {
                const V = physics.getPotentialAt(body.x, body.y);
                const pz = -Math.min(7.0, V) * renderer.zScale;
                const proj = renderer.project3D(body.x, body.y, pz, width, height);
                posX = proj.x;
                posY = proj.y;
            }

            const dx = pos.x - posX;
            const dy = pos.y - posY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // Área de tolerancia del click: radio de masa + 15px de margen
            if (dist < body.radius + 15) {
                foundBody = body;
                break;
            }
        }

        if (foundBody) {
            draggingBody = foundBody;
            draggingBody.isDragging = true;
            dragOffset.x = pos.x - foundBody.x;
            dragOffset.y = pos.y - foundBody.y;
        } else {
            // 2. Si no es masa, comprobar el modo en 3D
            if (renderer.viewMode === '3d' && chkMouseRotate.checked) {
                // Modo Rotar Cámara
                isRotatingCamera = true;
                startCameraAngleX = renderer.cameraAngleX;
                startCameraAngleY = renderer.cameraAngleY;
                startMousePos = pos;
            } else {
                // Modo Disparar Partícula (2D estándar o 3D con rotación apagada)
                launchStart = pos;
                launchCurrent = pos;
            }
        }
    }

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('touchmove', handleMove, { passive: false });

    function handleMove(e) {
        if (!draggingBody && !launchStart && !isRotatingCamera) return;
        
        if (e.cancelable) e.preventDefault();
        
        const pos = getMousePos(e);

        if (draggingBody) {
            if (renderer.viewMode === '3d') {
                // Mover masa en 2D agregando el delta del mouse para evitar desfasaje de perspectiva
                const mouseDeltaX = pos.x - lastMousePos.x;
                const mouseDeltaY = pos.y - lastMousePos.y;
                draggingBody.x += mouseDeltaX * 1.1;
                draggingBody.y += mouseDeltaY * 1.1;
            } else {
                draggingBody.x = pos.x - dragOffset.x;
                draggingBody.y = pos.y - dragOffset.y;
            }
        } else if (isRotatingCamera) {
            // Rotar cámara 3D en base al movimiento del mouse
            const dx = pos.x - startMousePos.x;
            const dy = pos.y - startMousePos.y;
            
            renderer.cameraAngleY = startCameraAngleY + dx * 0.007;
            // Clampar inclinación vertical para evitar que pase de cabeza
            renderer.cameraAngleX = Math.max(-1.35, Math.min(0.05, startCameraAngleX + dy * 0.007));
        } else if (launchStart) {
            launchCurrent = pos;
        }

        lastMousePos = pos;
    }

    window.addEventListener('mouseup', handleEnd);
    window.addEventListener('touchend', handleEnd);

    function handleEnd() {
        if (draggingBody) {
            draggingBody.isDragging = false;
            draggingBody = null;
        } else if (isRotatingCamera) {
            isRotatingCamera = false;
        } else if (launchStart && launchCurrent) {
            // Lanzamiento de partícula
            const dx = launchStart.x - launchCurrent.x;
            const dy = launchStart.y - launchCurrent.y;
            
            const speedScale = 0.15; 
            const vx = dx * speedScale;
            const vy = dy * speedScale;

            const palette = renderer.getPalette();
            
            // Lanzar desde las coordenadas lógicas reales
            physics.addParticle(launchStart.x, launchStart.y, vx, vy, palette.particle);
            
            launchStart = null;
            launchCurrent = null;
        }
    }

    // ==========================================
    // BUCLE DE ANIMACIÓN PRINCIPAL (requestAnimationFrame)
    // ==========================================
    function animate() {
        // 1. Actualizar posiciones en motor físico
        physics.updateParticles();

        // 2. Dibujar todo en el Canvas
        renderer.render(width, height);

        // 3. Dibujar vector de lanzamiento elástico
        if (launchStart && launchCurrent) {
            renderer.drawLaunchVector(launchStart.x, launchStart.y, launchCurrent.x, launchCurrent.y, width, height);
        }

        // Volver a ciclar
        requestAnimationFrame(animate);
    }

    // Cargar preset original de pizarra por defecto para iniciar de forma espectacular
    setTimeout(() => {
        loadPreset('whiteboard');
        // Lanzar bucle físico/gráfico
        animate();
    }, 150);
});
