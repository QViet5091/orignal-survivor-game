import { GameObjects, Scene } from 'phaser';
import type { Enemy } from '../entities/Enemy';
import type { EnemySpawner } from './EnemySpawner';
import type { GemSystem } from './GemSystem';
import type { DamageNumbers } from './DamageNumbers';
import { audio } from '../audio/AudioManager';

const MAX_HIT_FX_PER_FRAME = 10; // giới hạn hạt tia lửa mỗi frame để vòng sát thương không làm giật

/** Nơi duy nhất xử lý sát thương lên quái: số nổi, nháy trắng, chết, rơi XP, hiệu ứng, âm thanh. */
export class CombatSystem {
    kills = 0;
    /** Gọi khi một boss bị hạ. Game dùng để trao thưởng hoặc kết thúc màn chơi. */
    onBossKilled: ((boss: Enemy) => void) | null = null;

    private scene: Scene;
    private spawner: EnemySpawner;
    private gems: GemSystem;
    private numbers: DamageNumbers;
    private burst: GameObjects.Particles.ParticleEmitter;
    private hitFx: GameObjects.Particles.ParticleEmitter;
    private hitFxThisFrame = 0;

    constructor(scene: Scene, spawner: EnemySpawner, gems: GemSystem, numbers: DamageNumbers) {
        this.scene = scene;
        this.spawner = spawner;
        this.gems = gems;
        this.numbers = numbers;
        this.burst = scene.add.particles(0, 0, 'spark', {
            speed: { min: 50, max: 160 },
            lifespan: 300,
            scale: { start: 1.2, end: 0 },
            emitting: false,
        });
        this.burst.setDepth(6);
        this.hitFx = scene.add.particles(0, 0, 'spark', {
            speed: { min: 30, max: 90 },
            lifespan: 160,
            scale: { start: 0.8, end: 0 },
            emitting: false,
        });
        this.hitFx.setDepth(9);
    }

    /** Gọi một lần ở đầu mỗi frame để đặt lại bộ đếm hiệu ứng. */
    beginFrame(): void {
        this.hitFxThisFrame = 0;
    }

    dealDamage(enemy: Enemy, amount: number, now: number): void {
        if (!enemy.active) return;
        const dead = enemy.takeDamage(amount, now);
        this.numbers.show(enemy.x, enemy.y - enemy.radius, amount);
        if (dead) {
            this.kill(enemy);
            return;
        }
        audio.sfx('hit');
        if (this.hitFxThisFrame < MAX_HIT_FX_PER_FRAME) {
            this.hitFxThisFrame++;
            this.hitFx.explode(2, enemy.x, enemy.y);
        }
    }

    private kill(enemy: Enemy): void {
        this.kills++;
        if (enemy.xp > 0) this.gems.drop(enemy.x, enemy.y, enemy.xp);
        this.burst.setParticleTint(enemy.color);
        this.burst.explode(enemy.boss ? 30 : 6, enemy.x, enemy.y);
        this.spawner.kill(enemy);

        if (enemy.boss) {
            audio.sfx('bossDie');
            this.scene.cameras.main.shake(500, 0.012);
            this.scene.cameras.main.flash(250, 255, 255, 255);
            if (this.onBossKilled) this.onBossKilled(enemy);
        } else {
            audio.sfx('kill');
        }
    }
}