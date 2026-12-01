import { GameObjects, Scene } from 'phaser';
import { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import { ENEMIES, MAX_ENEMY_RADIUS } from '../data/enemies';
import type { EnemyId } from '../data/enemies';
import { BOSSES, SCALING, SPAWN_SETTINGS, waveAt } from '../data/waves';
import type { Wave, WaveEntry } from '../data/waves';
import { DEV_STRESS, DEV_TIME_SCALE } from '../data/run';
import { SpatialGrid } from '../utils/spatialGrid';
import { audio } from '../audio/AudioManager';
import type { EnemyBullets } from './EnemyBullets';

export class EnemySpawner {
    /** Lưới không gian của quái đang hoạt động, dựng lại mỗi frame trong update(). Vũ khí dùng để tìm quái gần. */
    readonly grid = new SpatialGrid<Enemy>(64, 12, 1024);

    private scene: Scene;
    private group: GameObjects.Group;
    private bullets: EnemyBullets;
    private elapsedMs = 0; // đồng hồ màn chơi (đã nhân DEV_TIME_SCALE)
    private acc = 0;
    private nextBoss = 0;
    private active: Enemy[] = []; // dùng lại mỗi frame để tránh cấp phát mảng mới
    private tmp: Enemy[] = []; // mảng kết quả truy vấn lưới, dùng lại
    private pt = { x: 0, y: 0 }; // điểm trên vòng sinh quái, dùng lại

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

        // Vùng nhìn thấy (quanh người chơi) để bỏ qua hiệu ứng cho quái ở ngoài màn hình
        const cam = this.scene.cameras.main;
        const halfW = cam.width / 2 / cam.zoom + 80;
        const halfH = cam.height / 2 / cam.zoom + 80;
        const relocate2 = SPAWN_SETTINGS.relocateDist * SPAWN_SETTINGS.relocateDist;

        const dtSec = dtMs / 1000;
        for (let i = 0; i < act.length; i++) {
            const e = act[i];
            e.act(dtSec, now, player.x, player.y, this.bullets);

            // Quái bị bỏ lại quá xa: dời về vòng sinh quái để luôn có áp lực quanh người chơi
            let dx = e.x - player.x;
            let dy = e.y - player.y;
            if (!e.boss && dx * dx + dy * dy > relocate2) {
                this.ringPoint(player);
                e.x = this.pt.x;
                e.y = this.pt.y;
                dx = e.x - player.x;
                dy = e.y - player.y;
            }
            e.tickEffects(now, Math.abs(dx) < halfW && Math.abs(dy) < halfH);
        }

        // Dựng lưới không gian một lần mỗi frame cho các hệ thống bên dưới và vũ khí
        const grid = this.grid;
        grid.clear();
        for (let i = 0; i < act.length; i++) grid.insert(act[i]);

        this.separate(act);
        this.contactPlayer(player, now);
    }

    private checkBosses(player: Player): void {
        const sec = this.elapsedMs / 1000;
        while (this.nextBoss < BOSSES.length && sec >= BOSSES[this.nextBoss].atSec) {
            const ev = BOSSES[this.nextBoss];
            this.nextBoss++;
            this.ringPoint(player);
            this.spawnAt(ev.id, this.pt.x, this.pt.y, 1, 1);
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
        const maxAlive = wave.maxAlive * DEV_STRESS;

        this.acc += wave.rate * DEV_STRESS * (dtMs / 1000);
        let alive = this.group.countActive(true);
        while (this.acc >= 1) {
            this.acc -= 1;
            const entry = this.pickEntry(wave);
            const pack = entry.pack ?? 1;
            if (alive + pack > maxAlive) continue;

            // Cả đàn xuất hiện chụm lại quanh một điểm
            this.ringPoint(player);
            const px = this.pt.x;
            const py = this.pt.y;
            for (let i = 0; i < pack; i++) {
                const ox = pack > 1 ? (Math.random() - 0.5) * 60 : 0;
                const oy = pack > 1 ? (Math.random() - 0.5) * 60 : 0;
                this.spawnAt(entry.id, px + ox, py + oy, hpMult, dmgMult);
            }
            alive += pack;
        }
    }

    /** Ghi vào this.pt một điểm ngẫu nhiên trên vòng tròn ngay ngoài màn hình, quanh người chơi. */
    private ringPoint(player: Player): void {
        const cam = this.scene.cameras.main;
        const radius = Math.hypot(cam.width, cam.height) / 2 / cam.zoom + SPAWN_SETTINGS.ringMargin;
        const angle = Math.random() * Math.PI * 2;
        this.pt.x = player.x + Math.cos(angle) * radius;
        this.pt.y = player.y + Math.sin(angle) * radius;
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
     * Đẩy các quái đang chồng lên nhau ra xa, chỉ xét những quái ở ô lân cận (lưới không gian).
     * Mỗi quái tự dịch ra khỏi hàng xóm của nó; boss không bị đẩy.
     */
    private separate(act: Enemy[]): void {
        const sep = SPAWN_SETTINGS.separation;
        const tmp = this.tmp;
        for (let i = 0; i < act.length; i++) {
            const a = act[i];
            if (a.boss) continue;

            const n = this.grid.query(a.x, a.y, a.radius + MAX_ENEMY_RADIUS, tmp);
            for (let j = 0; j < n; j++) {
                const b = tmp[j];
                if (b === a) continue;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const min = a.radius + b.radius;
                const d2 = dx * dx + dy * dy;
                if (d2 >= min * min) continue;

                const d = Math.sqrt(d2);
                const nx = d < 0.001 ? 1 : dx / d;
                const ny = d < 0.001 ? 0 : dy / d;
                const push = (min - d) * sep * (b.boss ? 1 : 0.5); // hai quái thường chia đôi, gặp boss thì quái thường tự dịch hết
                a.x -= nx * push;
                a.y -= ny * push;
            }
        }
    }

    private contactPlayer(player: Player, now: number): void {
        const tmp = this.tmp;
        const n = this.grid.query(player.x, player.y, player.radius + MAX_ENEMY_RADIUS, tmp);
        for (let i = 0; i < n; i++) {
            const e = tmp[i];
            const dx = e.x - player.x;
            const dy = e.y - player.y;
            const min = e.radius + player.radius;
            if (dx * dx + dy * dy < min * min) {
                player.takeDamage(e.damage, now);
            }
        }
    }
}