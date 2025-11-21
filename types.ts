export interface Point {
    x: number;
    y: number;
}

export interface Entity extends Point {
    radius: number;
    color: string;
    vx: number;
    vy: number;
}

export interface Player extends Entity {
    angle: number;
    hp: number;
    maxHp: number;
}

export interface Enemy extends Entity {
    hp: number;
    speed: number;
}

export interface Projectile extends Entity {
    damage: number;
    life: number; // frames or time to live
}

export interface Particle extends Entity {
    life: number;
    maxLife: number;
    alpha: number;
}

export interface GameState {
    isPlaying: boolean;
    isGameOver: boolean;
    score: number;
    wave: number;
}

export interface Ability {
    id: string;
    name: string;
    key: string;
    cooldownMs: number;
    lastUsed: number;
    color: string;
    description: string;
}