/** Cài đặt người chơi. Hiện chỉ giữ trong bộ nhớ; Giai đoạn 10 sẽ lưu vào localStorage. */
export const settings = {
    volume: 0.7, // âm lượng chung, 0 đến 1
    music: 0.5, // nhạc nền
    sfx: 0.8, // hiệu ứng âm thanh
};

function clamp01(v: number): number {
    return Math.min(1, Math.max(0, Math.round(v * 100) / 100));
}

export function setVolume(v: number): void {
    settings.volume = clamp01(v);
}

export function setMusicVolume(v: number): void {
    settings.music = clamp01(v);
}

export function setSfxVolume(v: number): void {
    settings.sfx = clamp01(v);
}