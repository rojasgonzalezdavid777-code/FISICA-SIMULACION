/**
 * physics.js - Motor de física y matemáticas para el simulador de 3 cuerpos.
 * Implementa el cálculo del potencial gravitatorio y la integración Runge-Kutta 4 (RK4).
 */

class PhysicsEngine {
    constructor() {
        this.G = 1.0;
        this.dt = 0.03;
        this.softening = 400; // epsilon^2 para evitar fuerzas infinitas (epsilon = 20px)
        this.bodies = [];
        this.particles = [];
        
        // Calibración visual: Ajusta la escala del potencial para que caiga en los rangos del whiteboard [0 - 4.7+]
        this.potentialScale = 50; 
    }

    /**
     * Define las tres masas grandes.
     */
    setBodies(bodies) {
        this.bodies = bodies.map(b => ({
            id: b.id,
            x: b.x,
            y: b.y,
            mass: b.mass,
            radius: Math.max(10, Math.min(25, 6 + b.mass * 0.025)), // Radio estético según masa
            isDragging: false,
            colorIndex: b.colorIndex || 0
        }));
    }

    /**
     * Calcula el potencial escalar V(x, y) en un punto dado del canvas.
     * V(x, y) = G * Sum( M_i / r_i )
     */
    getPotentialAt(x, y) {
        let sum = 0;
        for (let body of this.bodies) {
            const dx = x - body.x;
            const dy = y - body.y;
            const dist = Math.sqrt(dx * dx + dy * dy + this.softening);
            sum += body.mass / dist;
        }
        // Multiplicamos por G y por el factor de calibración para que los rangos numéricos
        // coincidan de forma hermosa con la escala de la pizarra original (0.0 a 5.0).
        return sum * this.G * (this.potentialScale / 100);
    }

    /**
     * Calcula el vector de aceleración gravitatoria ax, ay en un punto (x, y)
     * a = - Sum ( G * M_i * r_vector / r^3 )
     */
    getAccelerationAt(x, y) {
        let ax = 0;
        let ay = 0;
        
        for (let body of this.bodies) {
            const dx = x - body.x;
            const dy = y - body.y;
            const distSq = dx * dx + dy * dy + this.softening;
            const dist = Math.sqrt(distSq);
            
            // Ley de gravitación universal con factor de ablandamiento (softening)
            const forceMagnitude = (this.G * body.mass) / (distSq * dist);
            
            ax -= forceMagnitude * dx;
            ay -= forceMagnitude * dy;
        }
        
        return { ax, ay };
    }

    /**
     * Avanza el estado de una partícula un paso temporal (dt) usando Runge-Kutta 4 (RK4).
     * RK4 proporciona una excelente estabilidad de energía y conservación de órbita.
     */
    rk4Step(x, y, vx, vy) {
        const dt = this.dt;

        // k1
        const a1 = this.getAccelerationAt(x, y);
        const k1_x = vx;
        const k1_y = vy;
        const k1_vx = a1.ax;
        const k1_vy = a1.ay;

        // k2
        const x2 = x + k1_x * 0.5 * dt;
        const y2 = y + k1_y * 0.5 * dt;
        const vx2 = vx + k1_vx * 0.5 * dt;
        const vy2 = vy + k1_vy * 0.5 * dt;
        const a2 = this.getAccelerationAt(x2, y2);
        const k2_x = vx2;
        const k2_y = vy2;
        const k2_vx = a2.ax;
        const k2_vy = a2.ay;

        // k3
        const x3 = x + k2_x * 0.5 * dt;
        const y3 = y + k2_y * 0.5 * dt;
        const vx3 = vx + k2_vx * 0.5 * dt;
        const vy3 = vy + k2_vy * 0.5 * dt;
        const a3 = this.getAccelerationAt(x3, y3);
        const k3_x = vx3;
        const k3_y = vy3;
        const k3_vx = a3.ax;
        const k3_vy = a3.ay;

        // k4
        const x4 = x + k3_x * dt;
        const y4 = y + k3_y * dt;
        const vx4 = vx + k3_vx * dt;
        const vy4 = vy + k3_vy * dt;
        const a4 = this.getAccelerationAt(x4, y4);
        const k4_x = vx4;
        const k4_y = vy4;
        const k4_vx = a4.ax;
        const k4_vy = a4.ay;

        // Combinación ponderada final de RK4
        const nextX = x + (k1_x + 2 * k2_x + 2 * k3_x + k4_x) * (dt / 6);
        const nextY = y + (k1_y + 2 * k2_y + 2 * k3_y + k4_y) * (dt / 6);
        const nextVx = vx + (k1_vx + 2 * k2_vx + 2 * k3_vx + k4_vx) * (dt / 6);
        const nextVy = vy + (k1_vy + 2 * k2_vy + 2 * k3_vy + k4_vy) * (dt / 6);

        return { x: nextX, y: nextY, vx: nextVx, vy: nextVy };
    }

    /**
     * Agrega una partícula de prueba a la simulación.
     */
    addParticle(x, y, vx, vy, color = '#ffffff') {
        this.particles.push({
            x,
            y,
            vx,
            vy,
            trail: [],
            maxTrailLength: 300,
            active: true,
            color: color
        });
    }

    /**
     * Actualiza la posición de todas las partículas activas en un paso dt.
     */
    updateParticles() {
        for (let particle of this.particles) {
            if (!particle.active) continue;

            // Guardar posición previa en la estela
            particle.trail.push({ x: particle.x, y: particle.y });
            if (particle.trail.length > particle.maxTrailLength) {
                particle.trail.shift();
            }

            // Paso físico RK4
            const nextState = this.rk4Step(particle.x, particle.y, particle.vx, particle.vy);
            particle.x = nextState.x;
            particle.y = nextState.y;
            particle.vx = nextState.vx;
            particle.vy = nextState.vy;

            // Verificar si colisionó muy cerca de alguna de las masas grandes (para limpiar partículas inactivas)
            for (let body of this.bodies) {
                const dx = particle.x - body.x;
                const dy = particle.y - body.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < body.radius * 0.8) {
                    particle.active = false;
                }
            }

            // Desactivar si sale demasiado lejos de la pantalla de simulación (más de 2x tamaño de pantalla)
            const escapeRadius = 3000;
            if (Math.abs(particle.x) > escapeRadius || Math.abs(particle.y) > escapeRadius) {
                particle.active = false;
            }
        }

        // Filtrar y eliminar partículas muertas
        this.particles = this.particles.filter(p => p.active);
    }

    /**
     * Genera una trayectoria predicha de órbita (útil para el visor de honda al lanzar).
     * Simula en un hilo temporal rápido sin afectar el estado real.
     */
    predictTrajectory(startX, startY, startVx, startVy, steps = 180) {
        const points = [];
        let curX = startX;
        let curY = startY;
        let curVx = startVx;
        let curVy = startVy;

        for (let i = 0; i < steps; i++) {
            points.push({ x: curX, y: curY });
            const next = this.rk4Step(curX, curY, curVx, curVy);
            curX = next.x;
            curY = next.y;
            curVx = next.vx;
            curVy = next.vy;

            // Detener predicción si colisiona
            let collided = false;
            for (let body of this.bodies) {
                const dx = curX - body.x;
                const dy = curY - body.y;
                if (dx * dx + dy * dy < body.radius * body.radius) {
                    collided = true;
                    break;
                }
            }
            if (collided) break;
        }

        return points;
    }

    /**
     * Limpia todas las partículas activas de la pantalla.
     */
    clearParticles() {
        this.particles = [];
    }
}
