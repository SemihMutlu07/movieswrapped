import type { YearWrappedPayload, YearWrapStatus } from '@/lib/api'
import { yearWrapState } from '@/lib/yearWrapState'

export type WrapStatus = YearWrapStatus

export type StoryNotice = {
  kicker: string
  title: string
  body: string
}

export const WRAP_STATUSES: readonly WrapStatus[] = [
  'ok',
  'empty_year',
  'tiny',
  'private_or_missing',
  'no_ratings',
  'no_reviews',
  'diary_not_used',
  'partial',
  'preparing',
]

/** Full deck is the wrong shape: say what happened and offer the ZIP. */
export function isStatusOnly(status: WrapStatus): boolean {
  return status === 'empty_year' || status === 'private_or_missing' || status === 'diary_not_used' || status === 'preparing'
}

export function deriveWrapStatus(payload: YearWrappedPayload): WrapStatus {
  if (yearWrapState(payload) === 'being_prepared') return 'preparing'
  if (payload.status && (WRAP_STATUSES as readonly string[]).includes(payload.status)) return payload.status
  const entries = payload.entries ?? []
  const dated = entries.filter((entry) => entry.watch_date)
  if (payload.source === 'unavailable' || payload.ok === false) return 'private_or_missing'
  if (entries.length > 0 && dated.length === 0) return 'diary_not_used'
  if (dated.length === 0) {
    if (payload.coverage?.partial || payload.source === 'rss' || (payload.stats?.entry_count ?? 0) > 0) return 'partial'
    return 'empty_year'
  }
  if (payload.coverage?.partial || payload.source === 'rss') return 'partial'
  if (dated.length <= 3) return 'tiny'
  if (dated.every((entry) => entry.rating == null)) return 'no_ratings'
  return 'ok'
}

export function noticeFor(status: WrapStatus, logs: number): StoryNotice | null {
  switch (status) {
    case 'preparing':
      return {
        kicker: '2026',
        title: 'Wrapped hazırlanıyor.',
        body: 'Bu yılın günlüğü henüz hazır değil. Hazır olunca hikâye burada açılır.',
      }
    case 'empty_year':
      return {
        kicker: '2026',
        title: 'Bu yıl sessiz.',
        body: 'Günlükte 2026 filmi yok. Bir kayıt düştüğünde hikâye burada başlar.',
      }
    case 'preparing':
      return {
        kicker: '2026',
        title: 'Wrapped hazırlanıyor.',
        body: 'Bu yılın günlüğü henüz hazır değil. Hazır olunca hikâye burada açılır.',
      }
    case 'private_or_missing':
      return {
        kicker: 'Günlük',
        title: 'Bu günlüğü açamadık.',
        body: 'Hesap gizli, yok, ya da hazır bir 2026 günlüğü durmuyor. ZIP yükle, yıl sende kalsın.',
      }
    case 'diary_not_used':
      return {
        kicker: 'Günlük',
        title: 'Filmler var, günlük yok.',
        body: 'İzlemeler tarihsiz duruyor. Günlüğe tarih koyunca yılın sırası burada çıkar.',
      }
    case 'tiny':
      return {
        kicker: 'Kısa yıl',
        title: logs === 1 ? 'Tek kayıt.' : `${logs} kayıt.`,
        body: 'Tarih koymadan tuttuğun filmler bu sayfada görünmez. ZIP, tam yılı getirir.',
      }
    case 'partial':
      return {
        kicker: 'Eksik yıl',
        title: 'Bu, yılın bir parçası.',
        body: 'Akış kesildi ya da liste RSS ile sınırlı. Kartlar okunan kayıtlar. ZIP tam günlüğü getirir.',
      }
    case 'no_ratings':
      return {
        kicker: 'Puan',
        title: 'Yıldız yok.',
        body: 'Bu yıl puanlanmamış. Filmler yine de duruyor.',
      }
    case 'no_reviews':
      return {
        kicker: 'İnceleme',
        title: 'Yazı yok.',
        body: 'İnceleme düşmemiş. Kartlar filmlerden kuruldu.',
      }
    default:
      return null
  }
}
