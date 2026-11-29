import { GameObjects, Scene } from 'phaser';

/** Đạn của quái bắn về phía người chơi. Được tạo bởi Group (object pool). */
export class EnemyBullet extends GameObjects.Sprite {
    vx = 0;
    vy = 0;
    damage = 0;
    radius = 6;
    life = 0;

    constructor(scene: Scene, x: number, y: number, texture: string = 'ebullet') {
        super(scene, x, y, texture);
        this.setDepth(7);
    }
}