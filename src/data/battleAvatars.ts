export interface BattleAvatar {
  id: string;
  name: string;
  title: string;
  image: string;
  accentClass: string;
}

export const BATTLE_AVATARS: BattleAvatar[] = [
  {
    id: 'blade',
    name: '冰霜劍士',
    title: '極速斬擊型',
    image: '/arena/hero-blade.jpg',
    accentClass: 'from-sky-500 to-cyan-400',
  },
  {
    id: 'mage',
    name: '極光法師',
    title: '高連擊奧術型',
    image: '/arena/hero-mage.jpg',
    accentClass: 'from-teal-500 to-sky-400',
  },
  {
    id: 'mecha',
    name: '深海機甲',
    title: '重裝光束型',
    image: '/arena/hero-mecha.jpg',
    accentClass: 'from-blue-600 to-cyan-400',
  },
  {
    id: 'ranger',
    name: '風暴遊俠',
    title: '暴擊連射型',
    image: '/arena/hero-ranger.jpg',
    accentClass: 'from-cyan-500 to-teal-400',
  },
];

export const BOSS_AVATAR_IMAGE = '/arena/boss-core.jpg';

export function getBattleAvatar(avatarId?: string): BattleAvatar {
  return BATTLE_AVATARS.find((a) => a.id === avatarId) ?? BATTLE_AVATARS[0];
}
