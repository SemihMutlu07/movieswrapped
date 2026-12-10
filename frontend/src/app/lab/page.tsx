import { Suspense } from 'react'

import LabApp from '@/components/story-lab/LabApp'

export default function LabPage() {
  return (
    <Suspense fallback={<div className="slab-boot">Kartlar hazırlanıyor</div>}>
      <LabApp />
    </Suspense>
  )
}
