import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ABILITIES, CANVAS_HEIGHT, CANVAS_WIDTH, ENEMY_SIZE, ENEMY_SPEED_BASE, PLAYER_MAX_HP, PLAYER_RADIUS, PLAYER_SPEED } from './constants';
import { Enemy, Particle, Player, Projectile, Point } from './types';

const App: React.FC = () => {
    // --- React State for UI ---
    const [score, setScore] = useState(0);
    const [hp, setHp] = useState(PLAYER_MAX_HP);
    const [gameOver, setGameOver] = useState(false);
    const [cooldowns, setCooldowns] = useState({ Q: 0, W: 0, E: 0, R: 0 });
    
    // --- Mutable Game State (Refs for performance) ---
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const requestRef = useRef<number>(0);
    
    // Inputs
    const keysPressed = useRef<{ [key: string]: boolean }>({});
    const mousePos = useRef<Point>({ x: 0, y: 0 });

    // Entities
    const playerRef = useRef<Player>({
        x: CANVAS_WIDTH / 2,
        y: CANVAS_HEIGHT / 2,
        vx: 0,
        vy: 0,
        radius: PLAYER_RADIUS,
        color: '#3b82f6', // blue-500
        angle: 0,
        hp: PLAYER_MAX_HP,
        maxHp: PLAYER_MAX_HP
    });

    const enemiesRef = useRef<Enemy[]>([]);
    const projectilesRef = useRef<Projectile[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    
    // Game Mechanics State
    const frameCount = useRef(0);
    const scoreRef = useRef(0); // Ref version for loop access without dependency issues
    const isRunning = useRef(false);
    const lastTimeRef = useRef(0);
    
    // Cooldowns (Refs for synchronous game loop access)
    const abilityTimers = useRef({
        Q: 0,
        W: 0,
        E: 0,
        R: 0
    });

    // --- Helpers ---

    const spawnParticle = (x: number, y: number, color: string, count: number, speed = 2) => {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const vel = Math.random() * speed;
            particlesRef.current.push({
                x, y,
                vx: Math.cos(angle) * vel,
                vy: Math.sin(angle) * vel,
                color,
                radius: Math.random() * 3 + 1,
                life: 1.0,
                maxLife: 1.0,
                alpha: 1
            });
        }
    };

    const resetGame = useCallback(() => {
        playerRef.current = {
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
            vx: 0,
            vy: 0,
            radius: PLAYER_RADIUS,
            color: '#3b82f6',
            angle: 0,
            hp: PLAYER_MAX_HP,
            maxHp: PLAYER_MAX_HP
        };
        enemiesRef.current = [];
        projectilesRef.current = [];
        particlesRef.current = [];
        scoreRef.current = 0;
        frameCount.current = 0;
        
        // Reset Cooldowns
        const now = Date.now();
        abilityTimers.current = { Q: 0, W: 0, E: 0, R: 0 };
        setCooldowns({ Q: 0, W: 0, E: 0, R: 0 });

        setScore(0);
        setHp(PLAYER_MAX_HP);
        setGameOver(false);
        isRunning.current = true;
    }, []);

    // --- Ability Logic ---

    const useAbility = (key: 'Q' | 'W' | 'E' | 'R') => {
        const now = Date.now();
        const ability = ABILITIES[key];
        
        // Check cooldown
        if (now < abilityTimers.current[key]) return;

        // Set cooldown
        abilityTimers.current[key] = now + ability.cooldownMs;
        setCooldowns(prev => ({ ...prev, [key]: now + ability.cooldownMs }));

        const p = playerRef.current;

        if (key === 'Q') {
            // Fireball
            const angle = p.angle;
            projectilesRef.current.push({
                x: p.x + Math.cos(angle) * (p.radius + 10),
                y: p.y + Math.sin(angle) * (p.radius + 10),
                vx: Math.cos(angle) * 12,
                vy: Math.sin(angle) * 12,
                radius: 8,
                color: '#eab308', // yellow-500
                damage: 1,
                life: 600, // frames
            });
        } else if (key === 'W') {
            // Nova (Visual expanding ring handled in particles or special projectile)
            // Logic: Kill enemies nearby
            const range = 150;
            // Push visual effect
            for(let i=0; i<36; i++) {
                 const a = (i * 10) * Math.PI / 180;
                 particlesRef.current.push({
                    x: p.x, y: p.y,
                    vx: Math.cos(a) * 6,
                    vy: Math.sin(a) * 6,
                    color: '#3b82f6',
                    radius: 4,
                    life: 0.5,
                    maxLife: 0.5,
                    alpha: 1
                 });
            }

            enemiesRef.current = enemiesRef.current.filter(e => {
                const dx = e.x - p.x;
                const dy = e.y - p.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < range) {
                    spawnParticle(e.x, e.y, '#ef4444', 5);
                    scoreRef.current += 10;
                    return false; // Kill
                }
                return true;
            });
            setScore(scoreRef.current);
        } else if (key === 'E') {
            // Dash
            const dashDist = 150;
            const targetX = p.x + Math.cos(p.angle) * dashDist;
            const targetY = p.y + Math.sin(p.angle) * dashDist;
            
            // Trail effect
            spawnParticle(p.x, p.y, '#ffffff', 10);
            
            // Teleport
            p.x = Math.max(p.radius, Math.min(window.innerWidth - p.radius, targetX));
            p.y = Math.max(p.radius, Math.min(window.innerHeight - p.radius, targetY));
            
            spawnParticle(p.x, p.y, '#ffffff', 10);

        } else if (key === 'R') {
            // Meteor at Mouse Pos
            const mx = mousePos.current.x;
            const my = mousePos.current.y;
            const blastRadius = 200;

            // Visual Pre-warning (instant for now, but lets add particles)
            spawnParticle(mx, my, '#dc2626', 50, 8); // Big explosion

            enemiesRef.current = enemiesRef.current.filter(e => {
                const dx = e.x - mx;
                const dy = e.y - my;
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < blastRadius) {
                    spawnParticle(e.x, e.y, '#ef4444', 8);
                    scoreRef.current += 10;
                    return false;
                }
                return true;
            });
            setScore(scoreRef.current);
        }
    };

    // --- Game Loop ---

    const update = (deltaTime: number) => {
        if (!isRunning.current) return;

        const p = playerRef.current;

        // 1. Movement
        let dx = 0;
        let dy = 0;
        if (keysPressed.current['w']) dy -= 1;
        if (keysPressed.current['s']) dy += 1;
        if (keysPressed.current['a']) dx -= 1;
        if (keysPressed.current['d']) dx += 1;

        // Normalize diagonal movement
        if (dx !== 0 || dy !== 0) {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;
        }

        p.x += dx * PLAYER_SPEED;
        p.y += dy * PLAYER_SPEED;

        // Boundaries
        p.x = Math.max(p.radius, Math.min(window.innerWidth - p.radius, p.x));
        p.y = Math.max(p.radius, Math.min(window.innerHeight - p.radius, p.y));

        // Rotation (Angle towards mouse)
        const angle = Math.atan2(mousePos.current.y - p.y, mousePos.current.x - p.x);
        p.angle = angle;

        // 2. Spawning Enemies
        frameCount.current++;
        // Difficulty scales with score
        const spawnRate = Math.max(20, 60 - Math.floor(scoreRef.current / 100)); 
        
        if (frameCount.current % spawnRate === 0) {
            const side = Math.floor(Math.random() * 4); // 0: top, 1: right, 2: bottom, 3: left
            let ex = 0, ey = 0;
            const buffer = 50;
            switch(side) {
                case 0: ex = Math.random() * window.innerWidth; ey = -buffer; break;
                case 1: ex = window.innerWidth + buffer; ey = Math.random() * window.innerHeight; break;
                case 2: ex = Math.random() * window.innerWidth; ey = window.innerHeight + buffer; break;
                case 3: ex = -buffer; ey = Math.random() * window.innerHeight; break;
            }
            
            enemiesRef.current.push({
                x: ex, y: ey,
                vx: 0, vy: 0,
                radius: ENEMY_SIZE / 2,
                color: '#ef4444',
                hp: 1,
                speed: ENEMY_SPEED_BASE + (scoreRef.current / 1000)
            });
        }

        // 3. Update Enemies
        enemiesRef.current.forEach(e => {
            const angleToPlayer = Math.atan2(p.y - e.y, p.x - e.x);
            e.x += Math.cos(angleToPlayer) * e.speed;
            e.y += Math.sin(angleToPlayer) * e.speed;
        });

        // 4. Update Projectiles
        for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
            const proj = projectilesRef.current[i];
            proj.x += proj.vx;
            proj.y += proj.vy;
            proj.life--;
            
            // Remove off screen or expired
            if (proj.life <= 0 || 
                proj.x < 0 || proj.x > window.innerWidth || 
                proj.y < 0 || proj.y > window.innerHeight) {
                projectilesRef.current.splice(i, 1);
            }
        }

        // 5. Update Particles
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const part = particlesRef.current[i];
            part.x += part.vx;
            part.y += part.vy;
            part.life -= 0.02; // decay
            part.alpha = part.life / part.maxLife;
            if (part.life <= 0) {
                particlesRef.current.splice(i, 1);
            }
        }

        // 6. Collisions

        // Projectile vs Enemy
        for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
            const proj = projectilesRef.current[i];
            let hit = false;
            for (let j = enemiesRef.current.length - 1; j >= 0; j--) {
                const enemy = enemiesRef.current[j];
                // Simple box/circle approx collision
                const dx = proj.x - enemy.x;
                const dy = proj.y - enemy.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                
                if (dist < enemy.radius + proj.radius) {
                    // Hit
                    spawnParticle(enemy.x, enemy.y, '#ef4444', 3);
                    enemiesRef.current.splice(j, 1); // Kill enemy
                    hit = true;
                    scoreRef.current += 10;
                    setScore(scoreRef.current);
                    break; 
                }
            }
            if (hit) projectilesRef.current.splice(i, 1);
        }

        // Enemy vs Player
        for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
            const enemy = enemiesRef.current[i];
            const dx = enemy.x - p.x;
            const dy = enemy.y - p.y;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist < p.radius + enemy.radius) {
                // Damage Player
                p.hp -= 10;
                setHp(p.hp);
                enemiesRef.current.splice(i, 1); // Enemy dies on impact
                spawnParticle(p.x, p.y, '#ffffff', 5);
                
                if (p.hp <= 0) {
                    isRunning.current = false;
                    setGameOver(true);
                }
            }
        }
    };

    const draw = (ctx: CanvasRenderingContext2D) => {
        // Clear
        ctx.fillStyle = '#111827'; // dark bg
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

        // Grid lines (optional aesthetic)
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1;
        const gridSize = 50;
        for(let x=0; x<ctx.canvas.width; x+=gridSize) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ctx.canvas.height); ctx.stroke();
        }
        for(let y=0; y<ctx.canvas.height; y+=gridSize) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ctx.canvas.width, y); ctx.stroke();
        }

        // Draw Particles
        particlesRef.current.forEach(p => {
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
        });

        // Draw Player
        const p = playerRef.current;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        
        // Body
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // Gun/Pointer
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(0, -5, p.radius + 10, 10);
        
        ctx.restore();

        // Draw Enemies
        enemiesRef.current.forEach(e => {
            ctx.fillStyle = e.color;
            // Draw Square centered
            ctx.fillRect(e.x - e.radius, e.y - e.radius, e.radius * 2, e.radius * 2);
        });

        // Draw Projectiles
        projectilesRef.current.forEach(proj => {
            ctx.fillStyle = proj.color;
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
            ctx.fill();
        });
        
        // R Target Reticle (if cooldown is ready)
        const rReady = Date.now() > abilityTimers.current['R'];
        if (rReady && !gameOver && isRunning.current) {
             ctx.strokeStyle = 'rgba(220, 38, 38, 0.3)';
             ctx.lineWidth = 2;
             ctx.beginPath();
             ctx.arc(mousePos.current.x, mousePos.current.y, 200, 0, Math.PI * 2); // Meteor radius
             ctx.stroke();
             ctx.setLineDash([5, 5]);
             ctx.stroke();
             ctx.setLineDash([]);
        }
    };

    const animationLoop = (time: number) => {
        const deltaTime = time - lastTimeRef.current;
        lastTimeRef.current = time;

        update(deltaTime);
        
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) draw(ctx);
        }

        requestRef.current = requestAnimationFrame(animationLoop);
    };

    // --- Setup Listeners ---

    useEffect(() => {
        // Initialize Game
        resetGame();

        const handleKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            keysPressed.current[key] = true;

            if (isRunning.current) {
                if (key === 'q') useAbility('Q');
                if (key === 'w') useAbility('W');
                if (key === 'e') useAbility('E');
                if (key === 'r') useAbility('R');
            }

            if (gameOver && key === 'r') {
                resetGame();
            }
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            keysPressed.current[e.key.toLowerCase()] = false;
        };

        const handleMouseMove = (e: MouseEvent) => {
            mousePos.current = { x: e.clientX, y: e.clientY };
        };
        
        const handleResize = () => {
            if (canvasRef.current) {
                canvasRef.current.width = window.innerWidth;
                canvasRef.current.height = window.innerHeight;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('resize', handleResize);
        handleResize(); // Initial size

        // Start Loop
        requestRef.current = requestAnimationFrame(animationLoop);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(requestRef.current);
        };
    }, [gameOver, resetGame]);

    // --- Periodic UI Update for Cooldowns ---
    // We use a separate useEffect to trigger re-renders for the UI bars
    // This prevents the main game loop from being slowed down by React commits
    useEffect(() => {
        const interval = setInterval(() => {
            // Force update cooldown state just to refresh UI timers
            setCooldowns(prev => ({...prev})); 
        }, 100);
        return () => clearInterval(interval);
    }, []);


    return (
        <div className="relative w-full h-screen overflow-hidden bg-gray-900">
            <canvas
                ref={canvasRef}
                className="absolute top-0 left-0 w-full h-full cursor-crosshair"
            />

            {/* HUD - Top Left */}
            <div className="absolute top-4 left-4 flex flex-col gap-2 select-none">
                <div className="text-white text-4xl font-bold drop-shadow-md">
                    Score: {score}
                </div>
                <div className="w-64 h-6 bg-gray-700 rounded-full overflow-hidden border-2 border-gray-600">
                    <div 
                        className="h-full bg-red-500 transition-all duration-200 ease-out"
                        style={{ width: `${(hp / PLAYER_MAX_HP) * 100}%` }}
                    />
                </div>
                <div className="text-white text-sm font-bold drop-shadow-md">
                    HP: {hp}/{PLAYER_MAX_HP}
                </div>
            </div>

            {/* HUD - Abilities - Bottom Center */}
            <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex gap-4 select-none">
                {(['Q', 'W', 'E', 'R'] as const).map((key) => {
                    const ability = ABILITIES[key];
                    const isOnCooldown = Date.now() < cooldowns[key];
                    const remaining = isOnCooldown ? Math.ceil((cooldowns[key] - Date.now()) / 1000) : 0;
                    
                    return (
                        <div key={key} className="relative group">
                            {/* Ability Box */}
                            <div className={`
                                w-16 h-16 rounded-lg border-2 flex items-center justify-center text-2xl font-bold text-white shadow-lg transition-all
                                ${ability.color}
                                ${isOnCooldown ? 'opacity-50 grayscale border-gray-500' : 'opacity-100 border-white scale-105'}
                            `}>
                                {key}
                                {isOnCooldown && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 rounded-lg">
                                        <span className="text-white text-xl">{remaining}</span>
                                    </div>
                                )}
                            </div>
                            
                            {/* Tooltip / Info */}
                            <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 w-max bg-black bg-opacity-80 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                <div className="font-bold">{ability.name}</div>
                                <div className="text-gray-300">{ability.description}</div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Game Over Screen */}
            {gameOver && (
                <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-80 z-50">
                    <div className="text-center">
                        <h1 className="text-6xl font-bold text-red-500 mb-4 animate-bounce">GAME OVER</h1>
                        <p className="text-3xl text-white mb-8">Final Score: {score}</p>
                        <div className="text-xl text-gray-300 bg-gray-800 px-6 py-3 rounded-full border border-gray-600">
                            Press <span className="font-bold text-yellow-400 text-2xl mx-1">R</span> to Restart
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default App;