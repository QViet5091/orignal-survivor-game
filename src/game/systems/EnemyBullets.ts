import { GameObjects, Scene } from 'phaser';
import { EnemyBullet } from '../entities/EnemyBullet';
import type { Player } from '../entities/Player';

const LIFETIME_SEC = 5;

export class EnemyBullets {
    private group: GameObjects.Group;

    constructor(scene: Scene) {
        this.group = scene.add.group({ classType: EnemyBullet, maxSize: 300 });
    }

    get activeCount(): number {
        return this.group.countActive(true);
    }

    fire(x: number, y: number, angle: number, speed: number, damage: number): void {
        const b = this.group.get(x, y, 'ebullet') as EnemyBullet | null;
        if (!b) return; // pool đầy
        b.setPosition(x, y);
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.damage = damage;
        b.radius = 6;
        b.life = LIFETIME_SEC;
        b.setActive(true).setVisible(true);
    }

    update(dtMs: number, player: Player, now: number): void {
        const dt = dtMs / 1000;
        const list = this.group.getChildren() as EnemyBullet[];
        for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (!b.active) continue;

            b.life -= dt;
            if (b.life <= 0) {
                this.group.killAndHide(b);
                continue;
            }
            b.x += b.vx * dt;
            b.y += b.vy * dt;

            const dx = player.x - b.x;
            const dy = player.y - b.y;
            const r = player.radius + b.radius;
            if (dx * dx + dy * dy < r * r) {
                player.takeDamage(b.damage, now);
                this.group.killAndHide(b); // đạn biến mất dù người chơi đang miễn thương
            }
        }
    }
}