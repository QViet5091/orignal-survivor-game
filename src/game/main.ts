import { AUTO, Game, Scale } from 'phaser';
import type { Types } from 'phaser';
import { Boot } from './scenes/Boot';
import { Preloader } from './scenes/Preloader';
import { Start } from './scenes/Start';
import { MainMenu } from './scenes/MainMenu';
import { CharacterSelect } from './scenes/CharacterSelect';
import { Game as MainGame } from './scenes/Game';
import { UI } from './scenes/UI';
import { LevelUp } from './scenes/LevelUp';
import { Pause } from './scenes/Pause';
import { GameOver } from './scenes/GameOver';
import { Settings } from './scenes/Settings';

const config: Types.Core.GameConfig = {
    type: AUTO,
    width: 1024,
    height: 768,
    parent: 'game-container',
    backgroundColor: '#1a1a2e',
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH,
    },
    // Thứ tự quyết định lớp vẽ: scene đứng sau vẽ đè lên scene đứng trước
    scene: [Boot, Preloader, Start, MainMenu, CharacterSelect, MainGame, UI, LevelUp, Pause, GameOver, Settings],
};

const StartGame = (parent: string) => {
    return new Game({ ...config, parent });
};

export default StartGame;