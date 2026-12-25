import type { WrapCardId } from './plan'

/** The wrap's three colours. Every card leads with one, so the story is a third of each. */
export type Lead = 'orange' | 'green' | 'blue'

/** Size, left and top on a 390 × 844 phone, for the orange, the green and the blue circle. */
type Spot = [size: number, x: number, y: number]
type Scene = { lead: Lead, orbs: [Spot, Spot, Spot] }

/** The three never line up in a row: that is Letterboxd's logo, not ours. */
export const SCENES: Record<WrapCardId, Scene> = {
  '00-durum': { lead: 'green', orbs: [[150, 290, 640], [300, -130, 60], [110, 300, 130]] },
  '01-intro': { lead: 'green', orbs: [[230, 262, 655], [120, 300, 385], [190, -105, 330]] },
  '22-yuzde': { lead: 'blue', orbs: [[110, 320, 90], [130, -70, 700], [270, 215, 545]] },
  '02-toplam': { lead: 'orange', orbs: [[420, -15, 300], [120, -160, 700], [110, 300, 235]] },
  '29-kulup': { lead: 'blue', orbs: [[150, 290, 590], [120, -200, 60], [360, -150, 330]] },
  '23-saat': { lead: 'green', orbs: [[120, 310, 230], [330, -110, 330], [130, 300, 690]] },
  '24-tek': { lead: 'orange', orbs: [[380, 90, 330], [110, -60, 700], [100, 330, 180]] },
  '04-tam-puan': { lead: 'green', orbs: [[110, 330, 700], [430, 90, 240], [130, -75, 640]] },
  '08-oyuncu': { lead: 'blue', orbs: [[120, -70, 660], [110, 320, 150], [380, 110, 330]] },
  '26-yonetmen': { lead: 'orange', orbs: [[380, -140, 300], [120, 310, 660], [110, 320, 160]] },
  '27-sevdigin': { lead: 'green', orbs: [[120, -60, 180], [390, 30, 260], [130, 310, 690]] },
  '28-sevmedigin': { lead: 'blue', orbs: [[130, 310, 680], [110, 330, 190], [390, -60, 270]] },
  '20-donem': { lead: 'blue', orbs: [[110, 410, 640], [130, 300, 330], [300, -95, 340]] },
  '25-ortak': { lead: 'orange', orbs: [[340, 130, 420], [120, 320, 190], [130, -70, 640]] },
  '03-ilk-son': { lead: 'orange', orbs: [[210, 275, 690], [130, -85, 470], [110, -190, 120]] },
  '18-tahmin': { lead: 'blue', orbs: [[170, -75, 590], [110, 420, 120], [340, 140, 225]] },
  '13-seri': { lead: 'green', orbs: [[120, -180, 60], [300, 215, 430], [150, -100, 590]] },
  '30-gunler': { lead: 'orange', orbs: [[170, 300, 700], [110, -170, 640], [90, -160, 300]] },
  '05-ritim': { lead: 'orange', orbs: [[270, 175, 235], [120, -190, 740], [130, -65, 260]] },
  '14-en-uzun': { lead: 'blue', orbs: [[120, -60, 640], [110, 330, 120], [330, 130, 330]] },
  '15-kalpler': { lead: 'green', orbs: [[130, -70, 380], [340, 120, 420], [110, 320, 200]] },
  '19-tur': { lead: 'orange', orbs: [[310, 160, 290], [120, -70, 700], [110, -40, 260]] },
  '06-incelemeler': { lead: 'blue', orbs: [[120, 320, 700], [110, -60, 380], [310, 170, 250]] },
  '07-cumlen': { lead: 'green', orbs: [[110, 320, 110], [330, 140, 460], [140, -80, 620]] },
  '09-zendaya': { lead: 'orange', orbs: [[350, -110, 330], [110, 330, 220], [130, 300, 660]] },
  '17-ikiz': { lead: 'green', orbs: [[130, -70, 700], [330, 150, 200], [110, 330, 640]] },
  '21-karakter': { lead: 'blue', orbs: [[210, -115, -70], [290, 185, 430], [100, 430, 60]] },
  '31-tac': { lead: 'blue', orbs: [[190, -125, 640], [100, -170, 100], [380, 70, 225]] },
  '12-paylas': { lead: 'green', orbs: [[120, -190, 700], [120, 430, 500], [120, -190, 40]] },
}
