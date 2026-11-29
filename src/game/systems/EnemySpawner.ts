import { GameObjects, Scene } from 'phaser';
import { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import { ENEMIES } from '../data/enemies';
import type { EnemyId } from '../data/enemies';
import { BOSSES, SCALING, SPAWN_SETTINGS, waveAt } from '../data/waves';
import type { Wave, WaveEntry } from '../data/waves';
import { DEV_TIME_SCALE } from '../data/run';
import type { EnemyBullets } from './EnemyBullets';
import { audio } from '../audio/AudioManager';

export class EnemySpawner {
    private scene: Scene;
    private group: GameObjects.Group;
    private bullets: EnemyBullets;
    private elapsedMs = 0; // đồng hồ màn chơi (đã nhân DEV_TIME_SCALE)
    private acc = 0;
    private nextBoss = 0;
    private active: Enemy[] = []; // dùng lại mỗi frame để tránh cấp phát mảng mới

    constructor(scene: Scene, bullets: EnemyBullets) {
        this.scene = scene;
        this.bullets = bullets;
        // Object pool: quái chết được killAndHide rồi tái sử dụng bằng get()
        this.group = scene.add.group({ classType: Enemy, maxSize: -1 });
    }

    get activeCount(): number {
        return this.group.countActive(true);
    }

    /** Danh sách quái đang hoạt động, được dựng lại ở đầu mỗi lần update(). Phần tử có thể chết giữa chừng, nên luôn kiểm tra e.active. */
    get activeEnemies(): Enemy[] {
        return this.active;
    }

    /** Boss đang sống (nếu có), dùng cho thanh máu boss trên HUD. */
    get currentBoss(): Enemy | null {
        for (let i = 0; i < this.active.length; i++) {
            const e = this.active[i];
            if (e.active && e.boss) return e;
        }
        return null;
    }

    /** Đưa quái về pool (ẩn và đánh dấu không hoạt động). */
    kill(enemy: Enemy): void {
        this.group.killAndHide(enemy);
    }

    update(dtMs: number, player: Player, now: number): void {
        this.elapsedMs += dtMs * DEV_TIME_SCALE;
        this.checkBosses(player);
        this.spawnTick(dtMs, player);

        // Gom các quái đang hoạt động
        const list = this.group.getChildren() as Enemy[];
        const act = this.active;
        act.length = 0;
        for (let i = 0; i < list.length; i++) {
            if (list[i].active) act.push(list[i]);
        }

        const dtSec = dtMs / 1000;
        for (let i = 0; i < act.length; i++) {
            act[i].act(dtSec, now, player.x, player.y, this.bullets);
            act[i].tickEffects(now);
        }

        this.separate(act);
        this.contactPlayer(act, player, now);
    }

    private checkBosses(player: Player): void {
        const sec = this.elapsedMs / 1000;
        while (this.nextBoss < BOSSES.length && sec >= BOSSES[this.nextBoss].atSec) {
            const ev = BOSSES[this.nextBoss];
            this.nextBoss++;
            const p = this.ringPoint(player);
            this.spawnAt(ev.id, p.x, p.y, 1, 1);
            this.scene.cameras.main.shake(400, 0.006);
            audio.sfx('bossSpawn');
        }
    }

    private spawnTick(dtMs: number, player: Player): void {
        const sec = this.elapsedMs / 1000;
        const wave = waveAt(sec);
        const minutes = sec / 60;
        const hpMult = 1 + SCALING.hpPerMin * minutes;
        const dmgMult = 1 + SCALING.damagePerMin * minutes;

        this.acc += wave.rate * (dtMs / 1000);
        let alive = this.group.countActive(true);
        while (this.acc >= 1) {
            this.acc -= 1;
            const entry = this.pickEntry(wave);
            const pack = entry.pack ?? 1;
            if (alive + pack > wave.maxAlive) continue;

            // Cả đàn xuất hiện chụm lại quanh một điểm
            const p = this.ringPoint(player);
            for (let i = 0; i < pack; i++) {
                const ox = pack > 1 ? (Math.random() - 0.5) * 60 : 0;
                const oy = pack > 1 ? (Math.random() - 0.5) * 60 : 0;
                this.spawnAt(entry.id, p.x + ox, p.y + oy, hpMult, dmgMult);
            }
            alive += pack;
        }
    }

    /** Một điểm ngẫu nhiên trên vòng tròn ngay ngoài màn hình, quanh người chơi. */
    private ringPoint(player: Player): { x: number; y: number } {
        const cam = this.scene.cameras.main;
        const radius = Math.hypot(cam.width, cam.height) / 2 / cam.zoom + SPAWN_SETTINGS.ringMargin;
        const angle = Math.random() * Math.PI * 2;
        return { x: player.x + Math.cos(angle) * radius, y: player.y + Math.sin(angle) * radius };
    }

    private spawnAt(id: EnemyId, x: number, y: number, hpMult: number, dmgMult: number): void {
        const def = ENEMIES[id];
        const enemy = this.group.get(x, y, `enemy_${id}`) as Enemy;
        enemy.spawn(def, x, y, def.boss ? 1 : hpMult, def.boss ? 1 : dmgMult);
    }

    private pickEntry(wave: Wave): WaveEntry {
        const entries = wave.entries;
        let total = 0;
        for (let i = 0; i < entries.length; i++) total += entries[i].weight;
        let roll = Math.random() * total;
        for (let i = 0; i < entries.length; i++) {
            roll -= entries[i].weight;
            if (roll <= 0) return entries[i];
        }
        return entries[entries.length - 1];
    }

    /**
     * Đẩy các quái đang chồng lên nhau ra xa. Duyệt mọi cặp (O(n^2)) nên đủ dùng
     * cho vài trăm quái; Giai đoạn 9 sẽ thay bằng spatial hash. Boss không bị đẩy.
     */
    private separate(act: Enemy[]): void {
        const n = act.length;
        for (let i = 0; i < n; i++) {
            const a = act[i];
            for (let j = i + 1; j < n; j++) {
                const b = act[j];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const min = a.radius + b.radius;
                const d2 = dx * dx + dy * dy;
                if (d2 >= min * min) continue;

                const wa = a.boss ? 0 : 1;
                const wb = b.boss ? 0 : 1;
                if (wa + wb === 0) continue;

                const d = Math.sqrt(d2);
                const nx = d < 0.001 ? 1 : dx / d;
                const ny = d < 0.001 ? 0 : dy / d;
                const push = (min - d) * SPAWN_SETTINGS.separation;
                const share = push / (wa + wb);
                a.x -= nx * share * wa;
                a.y -= ny * share * wa;
                b.x += nx * share * wb;
                b.y += ny * share * wb;
            }
        }
    }

    private contactPlayer(act: Enemy[], player: Player, now: number): void {
        for (let i = 0; i < act.length; i++) {
            const e = act[i];
            const dx = e.x - player.x;
            const dy = e.y - player.y;
            const min = e.radius + player.radius;
            if (dx * dx + dy * dy < min * min) {
                player.takeDamage(e.damage, now);
            }
        }
    }
}