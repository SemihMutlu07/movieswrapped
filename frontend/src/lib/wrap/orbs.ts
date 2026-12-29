import type { WrapCardId } from './plan'

/** The wrap's three colours. Every card leads with one, so the story is a third of each. */
export type Lead = 'orange' | 'green' | 'blue'

/** Size, left and top on a 390 × 844 phone, for the orange, the green and the blue circle. */
type Spot = [size: number, x: number, y: number]
type Scene = { lead: Lead, orbs: [Spot, Spot, Spot] }

/** The three never line up in a row: that is Letterboxd's logo, not ours.
 * They sit behind posters and in the open middle of a card, or peek in from a corner,
 * so the title above and the closing line below stay on dark ground. */
export const SCENES: Record<WrapCardId, Scene> = {
  '00-durum': { lead: 'green', orbs: [[150, 300, 740], [260, -110, -90], [100, 320, 110]] },
  '01-intro': { lead: 'green', orbs: [[230, 240, 90], [120, -50, 330], [190, -110, 40]] },
  '22-yuzde': { lead: 'blue', orbs: [[110, 320, 90], [130, -70, 700], [270, 215, 545]] },
  '02-toplam': { lead: 'orange', orbs: [[350, 20, 315], [120, -200, 700], [110, 315, 285]] },
  '29-kulup': { lead: 'blue', orbs: [[150, 290, 590], [120, -200, 60], [360, -150, 330]] },
  '23-saat': { lead: 'green', orbs: [[80, 378, -55], [80, -60, 805], [80, 330, 795]] },
  '24-tek': { lead: 'orange', orbs: [[380, 90, 270], [110, -60, 700], [100, 330, 180]] },
  '04-tam-puan': { lead: 'green', orbs: [[100, 335, 600], [420, 60, 262], [130, -80, 540]] },
  '32-karar': { lead: 'orange', orbs: [[80, 378, -55], [80, -60, 805], [80, 330, 795]] },
  '08-oyuncu': { lead: 'blue', orbs: [[120, -75, 640], [110, 380, -80], [360, 300, 430]] },
  '26-yonetmen': { lead: 'orange', orbs: [[350, -150, 420], [120, 325, 660], [110, 380, -80]] },
  '27-sevdigin': { lead: 'green', orbs: [[120, -70, 230], [390, 30, 270], [130, 320, 720]] },
  '28-sevmedigin': { lead: 'blue', orbs: [[130, 320, 720], [110, 340, 230], [390, -60, 280]] },
  '20-donem': { lead: 'blue', orbs: [[110, 420, 640], [120, 330, 310], [190, -135, 320]] },
  '25-ortak': { lead: 'orange', orbs: [[340, 130, 360], [120, 330, 250], [130, -80, 600]] },
  '03-ilk-son': { lead: 'orange', orbs: [[190, 290, 470], [130, -85, 500], [110, -190, 120]] },
  '18-tahmin': { lead: 'blue', orbs: [[150, -85, 520], [110, 420, 120], [300, 190, 330]] },
  '13-seri': { lead: 'green', orbs: [[120, -180, 60], [300, 215, 360], [150, -100, 520]] },
  '30-gunler': { lead: 'orange', orbs: [[170, -300, 700], [110, -300, 640], [90, -300, 300]] },
  '05-ritim': { lead: 'orange', orbs: [[260, 190, 245], [120, -300, 740], [130, -70, 290]] },
  '14-en-uzun': { lead: 'blue', orbs: [[120, -75, 420], [110, 360, 250], [290, 140, 345]] },
  '15-kalpler': { lead: 'green', orbs: [[130, -70, 380], [340, 120, 420], [110, 340, 620]] },
  '19-tur': { lead: 'orange', orbs: [[200, 150, 370], [120, -300, 735], [110, -80, 380]] },
  '06-incelemeler': { lead: 'blue', orbs: [[80, 378, -55], [80, -60, 805], [80, 330, 795]] },
  '07-cumlen': { lead: 'green', orbs: [[100, 345, -55], [260, 230, 380], [130, -90, 470]] },
  '09-zendaya': { lead: 'orange', orbs: [[330, -120, 330], [110, 340, 290], [130, 320, 540]] },
  '17-ikiz': { lead: 'green', orbs: [[130, -90, 790], [300, 250, 300], [110, 340, 720]] },
  '21-karakter': { lead: 'blue', orbs: [[210, -115, -70], [280, 230, 330], [100, 430, 60]] },
  '31-tac': { lead: 'blue', orbs: [[170, -115, 540], [100, -300, 100], [360, 80, 250]] },
  '12-paylas': { lead: 'green', orbs: [[120, -190, 700], [120, 430, 500], [120, -190, 40]] },
}
