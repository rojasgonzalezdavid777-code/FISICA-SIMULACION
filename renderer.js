/**
 * renderer.js - Renderizador basado en HTML5 Canvas para el simulador de 3 cuerpos.
 * Dibuja el campo de potencial por contornos, vectores de fuerza, estelas orbitales y masas.
 * Ahora incluye soporte para visualización de pozos de potencial gravitatorio en 3D.
 */

class CanvasRenderer {
    constructor(canvas, physicsEngine) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.physics = physicsEngine;
        
        // Estilos e interruptores de visualización
        this.drawDiscrete = true;
        this.drawVectors = false;
        this.drawTrails = true;
        this.resolutionStep = 2; // 2x2 para equilibrio perfecto FPS/calidad
        
        // Parámetros de visualización 3D
        this.viewMode = '2d';      // '2d' o '3d'
        this.cameraAngleX = -0.55; // Ángulo de inclinación (Pitch)
        this.cameraAngleY = 0.45;  // Ángulo de rotación (Yaw)
        this.zScale = 45;          // Profundidad del pozo gravitatorio (Z)
        this.meshResolution = 26;  // Resolución de la grilla 3D (26x26 líneas)
        
        // Paleta activa por defecto
        this.activePaletteName = 'cosmos';
        
        // Configuración de Paletas
        this.palettes = {
            cosmos: {
                background: '#070514',
                ranges: [
                    { max: 0.70, color: [7, 5, 20] },      // Azul negro ultra-oscuro
                    { max: 1.50, color: [26, 15, 48] },    // Púrpura cósmico oscuro
                    { max: 2.20, color: [54, 22, 92] },    // Violeta neón profundo
                    { max: 2.90, color: [95, 38, 144] },   // Morado nebulosa
                    { max: 3.60, color: [162, 56, 168] },  // Magenta brillante
                    { max: 4.70, color: [219, 90, 150] },  // Rosado brillante
                    { max: Infinity, color: [255, 208, 133] } // Blanco-amarillo estelar
                ],
                particle: '#ffffff',
                particleGlow: '#a855f7',
                massColors: ['#3b82f6', '#10b981', '#ef4444']
            },
            cyberpunk: {
                background: '#05010a',
                ranges: [
                    { max: 0.70, color: [9, 1, 18] },      // Negro cyber
                    { max: 1.50, color: [22, 4, 43] },     // Violeta oscuro
                    { max: 2.20, color: [61, 12, 115] },   // Púrpura eléctrico
                    { max: 2.90, color: [0, 150, 200] },   // Azul cian oscuro
                    { max: 3.60, color: [178, 0, 255] },   // Violeta neón puro
                    { max: 4.70, color: [255, 0, 127] },   // Rosa neón/Fucsia
                    { max: Infinity, color: [255, 255, 0] } // Amarillo neón
                ],
                particle: '#00ffff',
                particleGlow: '#ff00ff',
                massColors: ['#00ffff', '#ff00ff', '#ffff00']
            },
            magma: {
                background: '#0f0502',
                ranges: [
                    { max: 0.70, color: [15, 5, 2] },       // Ceniza
                    { max: 1.50, color: [36, 6, 5] },       // Carbón ardiente
                    { max: 2.20, color: [87, 9, 7] },       // Lava oscura
                    { max: 2.90, color: [153, 24, 15] },    // Rojo incandescente
                    { max: 3.60, color: [212, 78, 19] },    // Naranja fundido
                    { max: 4.70, color: [240, 162, 24] },   // Amarillo fuego
                    { max: Infinity, color: [255, 240, 170] } // Núcleo solar
                ],
                particle: '#ffd600',
                particleGlow: '#ff3d00',
                massColors: ['#ff9100', '#ff3d00', '#ffd600']
            },
            whiteboard: {
                background: '#ffffff',
                ranges: [
                    { max: 0.70, color: [255, 255, 255] }, // Fondo blanco
                    { max: 1.50, color: [240, 244, 248] }, // Gris pizarra muy claro
                    { max: 2.20, color: [188, 212, 255] }, // Marcador azul diluido
                    { max: 2.90, color: [198, 246, 213] }, // Marcador verde diluido
                    { max: 3.60, color: [254, 215, 215] }, // Marcador rojo diluido
                    { max: 4.70, color: [254, 178, 178] }, // Rojo intenso de whiteboard
                    { max: Infinity, color: [26, 32, 44] }  // Negro carbón de marcador
                ],
                particle: '#1a202c',
                particleGlow: 'rgba(26, 32, 44, 0.25)',
                massColors: ['#1d4ed8', '#15803d', '#b91c1c']
            },
            neon: {
                background: '#020b08',
                ranges: [
                    { max: 0.70, color: [2, 11, 8] },      // Fondo ciber-selva
                    { max: 1.50, color: [5, 31, 22] },     // Jade muy oscuro
                    { max: 2.20, color: [9, 61, 43] },     // Esmeralda profundo
                    { max: 2.90, color: [18, 107, 75] },   // Verde digital
                    { max: 3.60, color: [0, 230, 118] },   // Neón lima
                    { max: 4.70, color: [178, 255, 89] },  // Verde brillante
                    { max: Infinity, color: [224, 242, 241] } // Menta resplandeciente
                ],
                particle: '#b2ff59',
                particleGlow: '#00e676',
                massColors: ['#00e5ff', '#00e676', '#b2ff59']
            }
        };
    }

    /**
     * Ajusta el tamaño lógico del canvas para coincidir con el tamaño en pantalla (incluyendo pantallas Retina).
     */
    resize() {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        return { width: rect.width, height: rect.height };
    }

    /**
     * Devuelve la paleta de colores activa.
     */
    getPalette() {
        return this.palettes[this.activePaletteName] || this.palettes.cosmos;
    }

    /**
     * Proyecta coordenadas 3D (x, y, z) a coordenadas 2D de pantalla aplicando rotación y perspectiva.
     * Z representa el pozo gravitatorio (hacia abajo).
     */
    project3D(x, y, z, width, height) {
        const cx = width / 2;
        const cy = height / 2;
        
        // Centrar las coordenadas en el origen
        let px = x - cx;
        let py = y - cy;
        let pz = z; // Z negativo va hacia abajo (pozo de Einstein)

        // 1. Rotar en el plano Y (Yaw / Giro horizontal)
        const cosY = Math.cos(this.cameraAngleY);
        const sinY = Math.sin(this.cameraAngleY);
        let x1 = px * cosY - pz * sinY;
        let z1 = px * sinY + pz * cosY;
        let y1 = py;

        // 2. Rotar en el plano X (Pitch / Giro vertical)
        const cosX = Math.cos(this.cameraAngleX);
        const sinX = Math.sin(this.cameraAngleX);
        let x2 = x1;
        let y2 = y1 * cosX - z1 * sinX;
        let z2 = y1 * sinX + z1 * cosX;

        // 3. Proyección de perspectiva lógica
        const cameraDist = 800; // Distancia de la cámara al centro
        const fov = 680;        // Campo visual
        const scale = fov / (cameraDist + z2);

        return {
            x: cx + x2 * scale,
            y: cy + y2 * scale,
            visible: z2 > -cameraDist,
            scale: scale
        };
    }

    /**
     * Renderiza el campo equipotencial de fondo coloreado.
     * Renderiza en bloques (grilla) y deja que la interpolación del canvas suavice los bordes.
     */
    drawPotentialField(width, height) {
        const step = this.resolutionStep;
        const palette = this.getPalette();
        const ranges = palette.ranges;
        
        // Creamos una textura temporal del tamaño de la grilla
        const gridW = Math.ceil(width / step);
        const gridH = Math.ceil(height / step);
        
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = gridW;
        tempCanvas.height = gridH;
        const tempCtx = tempCanvas.getContext('2d');
        const imgData = tempCtx.createImageData(gridW, gridH);
        const data = imgData.data;

        for (let gy = 0; gy < gridH; gy++) {
            const py = gy * step;
            for (let gx = 0; gx < gridW; gx++) {
                const px = gx * step;
                const V = this.physics.getPotentialAt(px, py);
                
                let r = 0, g = 0, b = 0;

                if (this.drawDiscrete) {
                    // Mapeo discreto (separado por colores fijos según rangos de la pizarra)
                    for (let range of ranges) {
                        if (V < range.max) {
                            r = range.color[0];
                            g = range.color[1];
                            b = range.color[2];
                            break;
                        }
                    }
                } else {
                    // Mapeo continuo (gradiente suave interpolado entre los rangos)
                    let found = false;
                    for (let i = 0; i < ranges.length - 1; i++) {
                        const r1 = ranges[i];
                        const r2 = ranges[i+1];
                        const minVal = i === 0 ? 0 : r1.max;
                        const maxVal = r2.max === Infinity ? r1.max * 2.5 : r2.max;

                        if (V >= minVal && V < maxVal) {
                            const t = (V - minVal) / (maxVal - minVal);
                            // Interpolación lineal HSL/RGB aproximada
                            r = Math.round(r1.color[0] + (r2.color[0] - r1.color[0]) * t);
                            g = Math.round(r1.color[1] + (r2.color[1] - r1.color[1]) * t);
                            b = Math.round(r1.color[2] + (r2.color[2] - r1.color[2]) * t);
                            found = true;
                            break;
                        }
                    }
                    if (!found) {
                        const lastRange = ranges[ranges.length - 1];
                        r = lastRange.color[0];
                        g = lastRange.color[1];
                        b = lastRange.color[2];
                    }
                }

                // Escribir en buffer RGBA
                const idx = (gy * gridW + gx) * 4;
                data[idx] = r;
                data[idx+1] = g;
                data[idx+2] = b;
                data[idx+3] = 255; // Opacidad total
            }
        }

        // Volcar el buffer en el canvas temporal y luego escalarlo al canvas principal
        tempCtx.putImageData(imgData, 0, 0);
        
        // Habilitar suavizado al redimensionar para un difuminado perfecto de curvas
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.drawImage(tempCanvas, 0, 0, gridW, gridH, 0, 0, width, height);
    }

    /**
     * Dibuja una malla 3D de curvas equipotenciales (Holograma deformado por la gravedad)
     */
    draw3DMesh(width, height) {
        const cols = this.meshResolution;
        const rows = this.meshResolution;
        const stepX = width / cols;
        const stepY = height / rows;
        
        const palette = this.getPalette();
        const isWhiteboard = this.activePaletteName === 'whiteboard';

        // 1. Calcular y almacenar todas las posiciones 3D proyectadas a 2D en una rejilla
        const grid = [];
        for (let r = 0; r <= rows; r++) {
            grid[r] = [];
            const py = r * stepY;
            for (let c = 0; c <= cols; c++) {
                const px = c * stepX;
                const V = this.physics.getPotentialAt(px, py);
                
                // Z es negativo (deformación de pozo de Einstein)
                const pz = -Math.min(7.5, V) * this.zScale;
                const proj = this.project3D(px, py, pz, width, height);
                
                grid[r][c] = {
                    x: proj.x,
                    y: proj.y,
                    V: V,
                    visible: proj.visible
                };
            }
        }

        this.ctx.save();
        this.ctx.lineWidth = 1.0;

        // Función rápida para obtener color de trazo en base al potencial
        const getStrokeColor = (V) => {
            const ranges = palette.ranges;
            for (let range of ranges) {
                if (V < range.max) {
                    return `rgb(${range.color[0]}, ${range.color[1]}, ${range.color[2]})`;
                }
            }
            const last = ranges[ranges.length - 1];
            return `rgb(${last.color[0]}, ${last.color[1]}, ${last.color[2]})`;
        };

        // 2. Dibujar líneas horizontales de la malla
        for (let r = 0; r <= rows; r++) {
            for (let c = 0; c < cols; c++) {
                const p1 = grid[r][c];
                const p2 = grid[r][c+1];
                if (!p1.visible || !p2.visible) continue;

                const avgV = (p1.V + p2.V) / 2;
                this.ctx.strokeStyle = getStrokeColor(avgV) + (isWhiteboard ? '33' : '4f'); // Opacidad en hexadecimal

                this.ctx.beginPath();
                this.ctx.moveTo(p1.x, p1.y);
                this.ctx.lineTo(p2.x, p2.y);
                this.ctx.stroke();
            }
        }

        // 3. Dibujar líneas verticales de la malla
        for (let c = 0; c <= cols; c++) {
            for (let r = 0; r < rows; r++) {
                const p1 = grid[r][c];
                const p2 = grid[r+1][c];
                if (!p1.visible || !p2.visible) continue;

                const avgV = (p1.V + p2.V) / 2;
                this.ctx.strokeStyle = getStrokeColor(avgV) + (isWhiteboard ? '33' : '4f');

                this.ctx.beginPath();
                this.ctx.moveTo(p1.x, p1.y);
                this.ctx.lineTo(p2.x, p2.y);
                this.ctx.stroke();
            }
        }

        this.ctx.restore();
    }

    /**
     * Dibuja flechas sutiles del campo de fuerza gravitatorio (vectores de aceleración).
     */
    drawForceVectors(width, height) {
        const spacing = 45; // Distancia entre flechas
        this.ctx.save();
        
        const palette = this.getPalette();
        const isWhiteboard = this.activePaletteName === 'whiteboard';
        this.ctx.strokeStyle = isWhiteboard ? 'rgba(0, 0, 0, 0.15)' : 'rgba(255, 255, 255, 0.12)';
        this.ctx.fillStyle = isWhiteboard ? 'rgba(0, 0, 0, 0.15)' : 'rgba(255, 255, 255, 0.12)';
        this.ctx.lineWidth = 1.2;

        for (let y = spacing / 2; y < height; y += spacing) {
            for (let x = spacing / 2; x < width; x += spacing) {
                const acc = this.physics.getAccelerationAt(x, y);
                const magnitude = Math.sqrt(acc.ax * acc.ay + acc.ax * acc.ax);
                if (magnitude < 0.01) continue;

                // Normalizar e inclinar flechas
                const dirX = acc.ax / magnitude;
                const dirY = acc.ay / magnitude;

                // Longitud proporcional pero limitada para que sea estético
                const len = Math.min(18, 2 + magnitude * 0.05);

                this.ctx.beginPath();
                this.ctx.moveTo(x - dirX * len * 0.5, y - dirY * len * 0.5);
                this.ctx.lineTo(x + dirX * len * 0.5, y + dirY * len * 0.5);
                this.ctx.stroke();

                // Cabeza de la flecha
                const headLen = 4;
                this.ctx.beginPath();
                this.ctx.moveTo(x + dirX * len * 0.5, y + dirY * len * 0.5);
                this.ctx.lineTo(
                    x + dirX * len * 0.5 - dirX * headLen + dirY * headLen * 0.5,
                    y + dirY * len * 0.5 - dirY * headLen - dirX * headLen * 0.5
                );
                this.ctx.lineTo(
                    x + dirX * len * 0.5 - dirX * headLen - dirY * headLen * 0.5,
                    y + dirY * len * 0.5 - dirY * headLen + dirX * headLen * 0.5
                );
                this.ctx.fill();
            }
        }
        
        this.ctx.restore();
    }

    /**
     * Dibuja los tres cuerpos masivos en 2D o proyectados en 3D.
     */
    drawMassiveBodies(width, height) {
        const palette = this.getPalette();
        const isWhiteboard = this.activePaletteName === 'whiteboard';
        
        this.physics.bodies.forEach((body, idx) => {
            const color = palette.massColors[idx % 3];
            
            // Determinar coordenadas de dibujado finales (2D directas o 3D proyectadas)
            let posX = body.x;
            let posY = body.y;
            let drawRadius = body.radius;
            let visible = true;

            if (this.viewMode === '3d') {
                const V = this.physics.getPotentialAt(body.x, body.y);
                // Clampar potencial de centro para evitar hundimiento infinito en el renderizado
                const pz = -Math.min(7.0, V) * this.zScale;
                const proj = this.project3D(body.x, body.y, pz, width, height);
                
                posX = proj.x;
                posY = proj.y;
                drawRadius = Math.max(4, body.radius * proj.scale); // Escalar tamaño por perspectiva
                visible = proj.visible;
            }

            if (!visible) return;

            this.ctx.save();
            
            // Efecto de brillo de fondo
            if (!isWhiteboard) {
                const glowRadius = drawRadius * 3;
                const glow = this.ctx.createRadialGradient(posX, posY, drawRadius * 0.5, posX, posY, glowRadius);
                glow.addColorStop(0, color);
                glow.addColorStop(0.3, color + '55'); // 33% opacidad
                glow.addColorStop(1, 'transparent');
                
                this.ctx.fillStyle = glow;
                this.ctx.beginPath();
                this.ctx.arc(posX, posY, glowRadius, 0, Math.PI * 2);
                this.ctx.fill();
            }

            // Anillo exterior orbital flotante
            this.ctx.strokeStyle = isWhiteboard ? color + '44' : color + '77';
            this.ctx.lineWidth = 1;
            this.ctx.setLineDash([4, 4]);
            this.ctx.beginPath();
            this.ctx.arc(posX, posY, drawRadius * 1.6, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.setLineDash([]); // Resetear dashes

            // Esfera central de la masa
            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.arc(posX, posY, drawRadius, 0, Math.PI * 2);
            this.ctx.fill();

            // Resplandor interior (3D sphere effect)
            const radGrad = this.ctx.createRadialGradient(
                posX - drawRadius * 0.3, posY - drawRadius * 0.3, drawRadius * 0.1,
                posX, posY, drawRadius
            );
            radGrad.addColorStop(0, '#ffffffbb');
            radGrad.addColorStop(0.8, 'transparent');
            
            this.ctx.fillStyle = radGrad;
            this.ctx.beginPath();
            this.ctx.arc(posX, posY, drawRadius, 0, Math.PI * 2);
            this.ctx.fill();

            // Etiqueta flotante con el identificador de masa M1, M2, M3
            this.ctx.fillStyle = isWhiteboard ? '#1e293b' : '#ffffff';
            this.ctx.font = `bold ${Math.max(9, Math.round(11 * (this.viewMode === '3d' ? Math.sqrt(drawRadius/body.radius) : 1)))}px Space Grotesk`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(`M${idx+1}`, posX, posY - drawRadius - 12);
            
            this.ctx.restore();
        });
    }

    /**
     * Dibuja las partículas activas y sus estelas orbitales (2D o 3D).
     */
    drawParticles(width, height) {
        const palette = this.getPalette();
        const isWhiteboard = this.activePaletteName === 'whiteboard';

        this.physics.particles.forEach(p => {
            // 1. Proyectar historial de órbita (trail) a coordenadas de renderizado
            let renderTrail = [];
            if (this.viewMode === '3d') {
                renderTrail = p.trail.map(pt => {
                    const V_pt = this.physics.getPotentialAt(pt.x, pt.y);
                    const pz_pt = -Math.min(6.5, V_pt) * this.zScale;
                    return this.project3D(pt.x, pt.y, pz_pt, width, height);
                }).filter(proj => proj.visible);
            } else {
                renderTrail = p.trail;
            }

            // Dibujar la estela de órbita (trail)
            if (this.drawTrails && renderTrail.length > 1) {
                this.ctx.save();
                
                for (let i = 1; i < renderTrail.length; i++) {
                    const pt1 = renderTrail[i - 1];
                    const pt2 = renderTrail[i];
                    
                    const ageRatio = i / renderTrail.length; // 0 antiguo, 1 nuevo
                    
                    this.ctx.strokeStyle = isWhiteboard 
                        ? `rgba(26, 32, 44, ${ageRatio * 0.55})` 
                        : `rgba(255, 255, 255, ${ageRatio * 0.65})`;
                    this.ctx.lineWidth = (1.0 + ageRatio * 2.0) * (this.viewMode === '3d' ? pt2.scale || 1.0 : 1.0);

                    this.ctx.beginPath();
                    this.ctx.moveTo(pt1.x, pt1.y);
                    this.ctx.lineTo(pt2.x, pt2.y);
                    this.ctx.stroke();
                }
                this.ctx.restore();
            }

            // 2. Proyectar y dibujar la partícula resplandeciente
            let posX = p.x;
            let posY = p.y;
            let partRadius = 4.0;
            let visible = true;

            if (this.viewMode === '3d') {
                const V = this.physics.getPotentialAt(p.x, p.y);
                const pz = -Math.min(6.5, V) * this.zScale;
                const proj = this.project3D(p.x, p.y, pz, width, height);
                posX = proj.x;
                posY = proj.y;
                partRadius = 4.0 * proj.scale;
                visible = proj.visible;
            }

            if (!visible) return;

            this.ctx.save();
            
            if (!isWhiteboard) {
                this.ctx.shadowBlur = 10;
                this.ctx.shadowColor = palette.particleGlow;
            }

            this.ctx.fillStyle = palette.particle;
            this.ctx.beginPath();
            this.ctx.arc(posX, posY, Math.max(1.5, partRadius), 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.restore();
        });
    }

    /**
     * Dibuja la predicción de órbita durante el lanzamiento con vector en 2D o 3D.
     */
    drawLaunchVector(startX, startY, curX, curY, width, height) {
        const palette = this.getPalette();
        const isWhiteboard = this.activePaletteName === 'whiteboard';

        // Calcular velocidad proporcional al estiramiento
        const vx = (startX - curX) * 0.15;
        const vy = (startY - curY) * 0.15;

        // Predecir los puntos de la órbita futura
        const trajectoryPoints = this.physics.predictTrajectory(startX, startY, vx, vy, 180);

        this.ctx.save();
        
        // 1. Proyectar la trayectoria futura para el renderizado
        let renderTrajectory = [];
        if (this.viewMode === '3d') {
            renderTrajectory = trajectoryPoints.map(pt => {
                const V_pt = this.physics.getPotentialAt(pt.x, pt.y);
                const pz_pt = -Math.min(6.5, V_pt) * this.zScale;
                return this.project3D(pt.x, pt.y, pz_pt, width, height);
            }).filter(proj => proj.visible);
        } else {
            renderTrajectory = trajectoryPoints;
        }

        // Dibujar línea predictiva discontinua resplandeciente
        this.ctx.strokeStyle = isWhiteboard ? '#2563eb' : '#ff00ff';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        
        if (renderTrajectory.length > 0) {
            this.ctx.moveTo(renderTrajectory[0].x, renderTrajectory[0].y);
            for (let i = 1; i < renderTrajectory.length; i++) {
                this.ctx.lineTo(renderTrajectory[i].x, renderTrajectory[i].y);
            }
        }
        this.ctx.stroke();
        this.ctx.setLineDash([]); // Limpiar dashes

        // 2. Proyectar línea del vector de lanzamiento (honda elástica)
        let lineStart = { x: startX, y: startY };
        let lineEnd = { x: curX, y: curY };

        if (this.viewMode === '3d') {
            const V_s = this.physics.getPotentialAt(startX, startY);
            const pz_s = -Math.min(6.5, V_s) * this.zScale;
            
            // Considerar el vector de velocidad coplanar con el pozo en el origen
            const projStart = this.project3D(startX, startY, pz_s, width, height);
            const projEnd = this.project3D(curX, curY, pz_s, width, height); // Coplanar a la misma altura del pozo
            
            lineStart = projStart;
            lineEnd = projEnd;
        }

        // Dibujar el vector elástico
        this.ctx.strokeStyle = isWhiteboard ? '#475569' : '#00ffff';
        this.ctx.lineWidth = 1.5;
        this.ctx.beginPath();
        this.ctx.moveTo(lineStart.x, lineStart.y);
        this.ctx.lineTo(lineEnd.x, lineEnd.y);
        this.ctx.stroke();

        // Puntos de anclaje
        this.ctx.fillStyle = isWhiteboard ? '#475569' : '#00ffff';
        this.ctx.beginPath();
        this.ctx.arc(lineStart.x, lineStart.y, 4, 0, Math.PI * 2);
        this.ctx.arc(lineEnd.x, lineEnd.y, 3, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();
    }

    /**
     * Ciclo principal de dibujo. Dibuja todas las capas una sobre otra de forma optimizada.
     */
    render(width, height) {
        this.ctx.clearRect(0, 0, width, height);
        const palette = this.getPalette();
        
        if (this.viewMode === '3d') {
            // RENDERIZADO 3D (Pozos de gravedad en perspectiva)
            // Fondo plano del color de fondo de la paleta
            this.ctx.fillStyle = palette.background;
            this.ctx.fillRect(0, 0, width, height);
            
            // Capa 1: Dibujar malla tridimensional de Einstein
            this.draw3DMesh(width, height);
            
            // Capa 2: Partículas activas y estelas de órbita proyectadas
            this.drawParticles(width, height);
            
            // Capa 3: Masas estelares grandes proyectadas
            this.drawMassiveBodies(width, height);
            
        } else {
            // RENDERIZADO 2D ESTÁNDAR
            // Capa 1: Campo de potencial coloreado (heatmap plano)
            this.drawPotentialField(width, height);
            
            // Capa 2: Flechas de campo de fuerza (si está activo)
            if (this.drawVectors) {
                this.drawForceVectors(width, height);
            }
            
            // Capa 3: Partículas activas y estelas
            this.drawParticles(width, height);
            
            // Capa 4: Masas grandes
            this.drawMassiveBodies(width, height);
        }
    }
}
