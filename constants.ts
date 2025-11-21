export const CANVAS_WIDTH = window.innerWidth;
export const CANVAS_HEIGHT = window.innerHeight;

export const PLAYER_SPEED = 4;
export const PLAYER_RADIUS = 15;
export const PLAYER_MAX_HP = 100;

export const ENEMY_SPAWN_RATE = 60; // frames
export const ENEMY_SPEED_BASE = 2;
export const ENEMY_SIZE = 20; // It's a square, so width/height

export const ABILITIES = {
    Q: {
        id: 'Q',
        name: 'Fireball',
        key: 'q',
        cooldownMs: 500,
        color: 'bg-yellow-500',
        description: 'Shoot a fireball'
    },
    W: {
        id: 'W',
        name: 'Nova',
        key: 'w',
        cooldownMs: 4000,
        color: 'bg-blue-500',
        description: 'Push enemies away'
    },
    E: {
        id: 'E',
        name: 'Dash',
        key: 'e',
        cooldownMs: 3000,
        color: 'bg-green-500',
        description: 'Teleport short distance'
    },
    R: {
        id: 'R',
        name: 'Meteor',
        key: 'r',
        cooldownMs: 10000,
        color: 'bg-red-600',
        description: 'Massive area damage'
    }
};