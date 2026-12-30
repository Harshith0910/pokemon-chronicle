(function () {
  'use strict';
  window.PC = window.PC || {};
  window.PC.MANGA_DATA = [
    { num: '1996', title: 'Pocket Monsters (Gag Series)', years: 'Apr 1996 – sequels', vols: 'CoroCoro', artId: 35, bg: '#FFE1EC', heroes: 'Red & rude Clefairy', summary: 'Kosaku Anakubo’s slapstick pioneer — the first true Pokémon manga, even making a cameo in the anime!' },
    { num: '1997', title: 'The Electric Tale of Pikachu', years: 'Apr 1997 – Dec 1999', vols: '4 Vols', artId: 25, bg: '#FFF29E', heroes: 'Ash, Misty, Brock', summary: 'Toshihiro Ono’s anime-loosened comic; the very first Pokémon manga published in English by VIZ.' },
    { num: 'ARC 1', title: 'Red, Green & Blue', years: '1997–1998', vols: 'Vol. 1–3', artId: 3, bg: '#FFC6C6', heroes: 'Red, Blue, Green', summary: 'Kanto Dex trio thwarts Team Rocket’s bird fusion Thu-Fi-Zer and Giovanni; Red wins the League!' },
    { num: 'ARC 2', title: 'Yellow', years: '1998–1999', vols: 'Vol. 4–7', artId: 25, bg: '#FFF5A8', heroes: 'Yellow, Pika, Blaine', summary: 'Yellow rescues frozen Red and unites Gym Leaders with Giovanni against Lance’s Elite Four.' },
    { num: 'ARC 3', title: 'Gold, Silver & Crystal', years: '1999–2002', vols: 'Vol. 8–15', artId: 160, bg: '#CDE8FF', heroes: 'Gold, Silver, Crystal', summary: 'Neo Team Rocket’s Mask of Ice (Pryce!) kidnaps kids & manipulates Celebi to bend time.' },
    { num: 'ARC 4', title: 'Ruby & Sapphire', years: '2002–2006', vols: 'Vol. 15–22', artId: 384, bg: '#FFD2E2', heroes: 'Ruby & Sapphire', summary: 'An 80-day Contest vs. Gym bet erupts into a cataclysm as Maxie & Archie awaken Groudon & Kyogre.' },
    { num: 'ARC 5', title: 'FireRed & LeafGreen', years: '2004–2007', vols: 'Vol. 22–26', artId: 386, bg: '#FFD7BE', heroes: 'Red, Blue, Green', summary: 'Original trio returns to the Sevii Islands to stop Giovanni from capturing extraterrestrial Deoxys.' },
    { num: 'ARC 6', title: 'Emerald', years: '2005–2008', vols: 'Vol. 26–29', artId: 385, bg: '#C9FFCA', heroes: 'Emerald + All 10 Holders', summary: 'Battle Frontier showdown where Guile Hideout steals Jirachi — uniting all 10 Dex Holders!' },
    { num: 'ARC 7', title: 'Diamond & Pearl', years: 'Nov 2006–Feb 2010', vols: 'Vol. 30–38', artId: 387, bg: '#D4E6FF', heroes: 'Diamond, Pearl, Platinum', summary: 'Mistaken bodyguards escort Platinum to Mt. Coronet while Cyrus detonates the Galactic Bomb.' },
    { num: 'ARC 8', title: 'Platinum', years: '2009–2010', vols: 'Vol. 38–40', artId: 487, bg: '#E8D4FF', heroes: 'Platinum & Looker', summary: 'Battle Frontier meets the Distortion World as Giratina & Charon pull Sinnoh toward chaos.' },
    { num: 'ARC 9', title: 'HeartGold & SoulSilver', years: '2010', vols: 'Vol. 41–43', artId: 493, bg: '#FFF0C4', heroes: 'Gold, Silver, Crystal', summary: 'Silver confronts Team Rocket’s Four Generals while Gold must restore Arceus’s faith in humanity.' },
    { num: 'ARC 10', title: 'Black & White', years: '2010–2013', vols: 'Vol. 43–51', artId: 643, bg: '#DCDCDC', heroes: 'Black & White', summary: 'Black dreams of winning the League with Reshiram while N & Team Plasma divide Unova.' },
    { num: 'ARC 11', title: 'Black 2 & White 2', years: 'Jul 2013–Apr 2020', vols: 'Vol. 52–55', artId: 646, bg: '#C8DEFF', heroes: 'Blake & Whitley', summary: 'Longest arc to finish serialization (6 yrs 8 mos): secret agent Blake vs. Colress’s frozen Unova.' },
    { num: 'ARC 12', title: 'X & Y', years: '2013–2016', vols: 'Vol. 55–62', artId: 718, bg: '#D6C7FF', heroes: 'X, Y, Shauna, Tierno', summary: 'Traumatized child prodigy X flees Team Flare & Lysandre while unlocking early Mega Evolution.' },
    { num: 'ARC 13', title: 'Omega Ruby & Alpha Sapphire', years: '2014–2016', vols: 'Vol. 62–65', artId: 384, bg: '#FFC9D8', heroes: 'Ruby, Sapphire, Emerald', summary: 'Hoenn trio reunites with Zinnia & Rayquaza to shatter the incoming Grand Meteoroid.' },
    { num: 'ARC 14', title: 'Sun, Moon, USUM', years: '2016–2019', vols: '6 Mini-Vols', artId: 800, bg: '#FFE9A8', heroes: 'Sun & Moon', summary: 'Courier Sun & pharmacist Moon navigate Ultra Wormholes, Team Skull & Aether’s dark secrets.' },
    { num: 'ARC 15', title: 'Sword & Shield', years: 'Nov 2019–Jun 2023', vols: '43 Chapters', artId: 888, bg: '#C7EAFF', heroes: 'Henry, Casey, Marvin', summary: 'Galar Gym Challenge meets Chairman Rose’s crisis; last arc fully printed in paper magazines.' },
    { num: 'ARC 16', title: 'Scarlet & Violet (Ongoing)', years: 'Aug 2023 – Present', vols: '5+ Mini-Vols', artId: 1008, bg: '#FFC4CE', heroes: 'Scarlet & Violet', summary: 'Paldea’s treasure hunt: Gyms, Team Star & Titans. Vol. 5 released in Japan Aug 28, 2026!' }
  ];
})();
