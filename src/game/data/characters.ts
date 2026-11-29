import { PLAYER_BASE } from './player';
import type { WeaponId } from './weapons';

export type CharacterId = 'mage' | 'knight' | 'hunter';

export interface CharacterDef {
    id: CharacterId;
    name: string;
    desc: string;
    color: number; // màu nhuộm nhân vật
    startWeapon: WeaponId;
    maxHpMult: number;
    speedMult: number;
    damageMult: number;
    cooldownMult: number; // nhỏ hơn 1 là hồi chiêu nhanh hơn
    pickupBonus: number; // cộng thêm vào bán kính hút XP (px)
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
    mage: {
        id: 'mage', name: 'Pháp sư', desc: 'Bắn đạn phép chính xác, hồi chiêu nhanh nhưng mỏng máu.',
        color: 0x4fc3f7, startWeapon: 'magicBolt',
        maxHpMult: 0.9, speedMult: 1.0, damageMult: 1.0, cooldownMult: 0.9, pickupBonus: 0,
    },
    knight: {
        id: 'knight', name: 'Hiệp sĩ', desc: 'Trâu bò, có lưỡi kiếm quay quanh người nhưng chạy chậm hơn.',
        color: 0xef9a9a, startWeapon: 'orbitBlade',
        maxHpMult: 1.3, speedMult: 0.92, damageMult: 1.0, cooldownMult: 1.0, pickupBonus: 0,
    },
    hunter: {
        id: 'hunter', name: 'Thợ săn', desc: 'Nhanh nhẹn, ném rìu xuyên quái, nhặt XP từ xa hơn.',
        color: 0x81c784, startWeapon: 'axe',
        maxHpMult: 0.85, speedMult: 1.15, damageMult: 1.1, cooldownMult: 1.0, pickupBonus: 25,
    },
};

export const CHARACTER_IDS: CharacterId[] = ['mage', 'knight', 'hunter'];

/** Các dòng chỉ số hiển thị trên thẻ chọn nhân vật. */
export function describeCharacter(def: CharacterDef): string[] {
    const pct = (m: number) => `${m >= 1 ? '+' : ''}${Math.round((m - 1) * 100)}%`;
    const lines = [
        `Máu: ${Math.round(PLAYER_BASE.maxHp * def.maxHpMult)}`,
        `Tốc độ chạy: ${pct(def.speedMult)}`,
    ];
    if (def.damageMult !== 1) lines.push(`Sát thương: ${pct(def.damageMult)}`);
    if (def.cooldownMult !== 1) lines.push(`Thời gian hồi: ${pct(def.cooldownMult)}`);
    if (def.pickupBonus > 0) lines.push(`Hút XP: +${def.pickupBonus} px`);
    return lines;
}