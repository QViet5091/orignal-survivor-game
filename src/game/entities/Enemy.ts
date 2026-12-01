import { GameObjects, Scene, TintModes } from 'phaser';
import type { EnemyDef } from '../data/enemies';
import type { EnemyBullets } from '../systems/EnemyBullets';
import { audio } from '../audio/AudioManager';

type AiState = 'move' | 'windup' | 'dash' | 'recover';

/**
 * Quái được tạo bởi Group (object pool), nên constructor không gọi
 * scene.add.existing: Group tự thêm vào scene. Dữ liệu thật được gán ở spawn().
 */
export class Enemy extends GameObjects.Sprite {
    def!: EnemyDef;
    hp = 1;
    maxHp = 1;
    speed = 0;
    damage = 0; // sát thương chạm (đã nhân hệ số theo thời gian)
    xp = 0;
    radius = 10;
    color = 0xffffff; // màu hình, dùng cho hiệu ứng khi chết
    boss = false;

    private dmgMult = 1;
    private flashUntil = 0;
    private aiState: AiState = 'move';
    private stateUntil = -1; // -1: chưa khởi tạo
    private nextShot = -1; // -1: chưa khởi tạo
    private dashX = 0;
    private dashY = 0;
    private ringToggle = false;
    private phase = 0; // lệch pha khi nảy để quái không nảy đồng loạt

    constructor(scene: Scene, x: number, y: number, texture: string = 'enemy_slime') {
        super(scene, x, y, texture);
        this.setDepth(5);
    }

    /** Gán dữ liệu cho một quái lấy từ pool (mới tạo hoặc tái sử dụng). */
    spawn(def: EnemyDef, x: number, y: number, hpMult: number = 1, dmgMult: number = 1): void {
        this.def = def;
        this.setTexture(`enemy_${def.id}`);
        this.setPosition(x, y);
        this.maxHp = Math.round(def.maxHp * hpMult);
        this.hp = this.maxHp;
        this.speed = def.speed;
        this.dmgMult = dmgMult;
        this.damage = def.damage * dmgMult;
        this.xp = def.xp;
        this.radius = def.radius;
        this.color = def.color;
        this.boss = def.boss === true;
        this.aiState = 'move';
        this.stateUntil = -1;
        this.nextShot = -1;
        this.ringToggle = false;
        this.phase = Math.random() * Math.PI * 2;
        this.flashUntil = 0;
        this.clearTint();
        this.setActive(true).setVisible(true);
    }

    /** Hành vi mỗi frame, tùy loại quái. */
    act(dtSec: number, now: number, px: number, py: number, bullets: EnemyBullets): void {
        switch (this.def.behavior) {
            case 'ranged':
                this.actRanged(dtSec, now, px, py, bullets);
                break;
            case 'charger':
                this.actCharger(dtSec, now, px, py);
                break;
            case 'ring':
                this.actRing(dtSec, now, px, py, bullets);
                break;
            default:
                this.chase(px, py, dtSec);
        }
    }

    /** Đuổi thẳng tới mục tiêu, không dùng pathfinding. */
    chase(targetX: number, targetY: number, dtSec: number): void {
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) return;
        const step = this.speed * dtSec;
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
    }

    /** Trả về true nếu quái chết. */
    takeDamage(amount: number, now: number): boolean {
        this.hp -= amount;
        this.setTint(0xffffff).setTintMode(TintModes.FILL); // nháy trắng (Phaser 4)
        this.flashUntil = now + 80;
        return this.hp <= 0;
    }

    tickEffects(now: number, visible: boolean = true): void {
        // Nảy nhẹ (co giãn) cho sinh động; bỏ qua khi quái ở ngoài màn hình cho đỡ tốn
        if (visible) {
            const w = Math.sin(now * 0.012 + this.phase) * (this.boss ? 0.03 : 0.07);
            this.setScale(1 + w, 1 - w);
        }

        if (this.flashUntil > 0 && now >= this.flashUntil) {
            this.flashUntil = 0;
            this.applyStateTint();
        }
    }

    private applyStateTint(): void {
        if (this.aiState === 'windup') this.setTint(0xff5252).setTintMode(TintModes.MULTIPLY);
        else this.clearTint(); // clearTint cũng trả chế độ tint về MULTIPLY
    }

    /** Cung thủ: giữ khoảng cách và bắn về phía người chơi. */
    private actRanged(dtSec: number, now: number, px: number, py: number, bullets: EnemyBullets): void {
        const r = this.def.ranged;
        if (!r) {
            this.chase(px, py, dtSec);
            return;
        }
        const dx = px - this.x;
        const dy = py - this.y;
        const dist = Math.hypot(dx, dy) || 1;

        if (dist > r.keepDistance) {
            this.x += (dx / dist) * this.speed * dtSec;
            this.y += (dy / dist) * this.speed * dtSec;
        } else if (dist < r.keepDistance * 0.75) {
            this.x -= (dx / dist) * this.speed * 0.7 * dtSec;
            this.y -= (dy / dist) * this.speed * 0.7 * dtSec;
        }

        if (this.nextShot < 0) this.nextShot = now + Math.random() * r.cooldown * 1000;
        if (now >= this.nextShot && dist < r.range) {
            this.nextShot = now + r.cooldown * 1000;
            const base = Math.atan2(dy, dx);
            for (let i = 0; i < r.count; i++) {
                const a = base + (i - (r.count - 1) / 2) * r.spread;
                bullets.fire(this.x, this.y, a, r.bulletSpeed, r.bulletDamage * this.dmgMult);
            }
            audio.sfx('enemyShot');
        }
    }

    /** Quái Vương: đuổi, đứng yên báo hiệu (đỏ), lao thẳng, nghỉ, lặp lại. */
    private actCharger(dtSec: number, now: number, px: number, py: number): void {
        const c = this.def.charge;
        if (!c) {
            this.chase(px, py, dtSec);
            return;
        }
        if (this.stateUntil < 0) this.stateUntil = now + c.cooldown * 1000;

        switch (this.aiState) {
            case 'move':
                this.chase(px, py, dtSec);
                if (now >= this.stateUntil) {
                    this.aiState = 'windup';
                    this.stateUntil = now + c.windup * 1000;
                    this.applyStateTint();
                    audio.sfx('warn');
                }
                break;
            case 'windup':
                if (now >= this.stateUntil) {
                    const dx = px - this.x;
                    const dy = py - this.y;
                    const len = Math.hypot(dx, dy) || 1;
                    this.dashX = dx / len; // khóa hướng lao lúc kết thúc báo hiệu
                    this.dashY = dy / len;
                    this.aiState = 'dash';
                    this.stateUntil = now + c.duration * 1000;
                    this.applyStateTint();
                }
                break;
            case 'dash':
                this.x += this.dashX * this.speed * c.speedMult * dtSec;
                this.y += this.dashY * this.speed * c.speedMult * dtSec;
                if (now >= this.stateUntil) {
                    this.aiState = 'recover';
                    this.stateUntil = now + c.recover * 1000;
                }
                break;
            case 'recover':
                if (now >= this.stateUntil) {
                    this.aiState = 'move';
                    this.stateUntil = now + c.cooldown * 1000;
                }
                break;
        }
    }

    /** Boss cuối: đuổi chậm và bắn vòng đạn; dưới 50% máu thì bắn dày và nhanh hơn. */
    private actRing(dtSec: number, now: number, px: number, py: number, bullets: EnemyBullets): void {
        const r = this.def.ring;
        this.chase(px, py, dtSec);
        if (!r) return;

        if (this.nextShot < 0) this.nextShot = now + 1500;
        if (now < this.nextShot) return;

        const enraged = this.hp < this.maxHp * 0.5;
        this.nextShot = now + r.cooldown * 1000 * (enraged ? 0.6 : 1);
        const count = enraged ? Math.round(r.count * 1.5) : r.count;
        this.ringToggle = !this.ringToggle;
        const offset = this.ringToggle ? Math.PI / count : 0; // xen kẽ để vòng sau lấp khe vòng trước
        for (let i = 0; i < count; i++) {
            const a = offset + (i * Math.PI * 2) / count;
            bullets.fire(this.x, this.y, a, r.bulletSpeed, r.bulletDamage * this.dmgMult);
        }
        audio.sfx('ring');
    }
}