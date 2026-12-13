'use client'
import Link from 'next/link'
import { ArrowUpRight, CarFront, Layers3, Ruler, Sparkles, Tag } from 'lucide-react'
import type { SmartCollectionItem } from '@/lib/smart-collections'
import { getSmartCollections, type SmartCollection, type SmartCollectionField } from '@/lib/smart-collections'

const ICONS = { manufacturer: CarFront, brand: Tag, scale: Ruler, series: Layers3 } satisfies Record<SmartCollectionField, typeof CarFront>

function SmartCard({ group, index }: { group: SmartCollection; index: number }) {
  const Icon = ICONS[group.field]
  return <Link href={'/itens?grupo=' + encodeURIComponent(group.id)} className="smart-collection-card"
    style={{ animationDelay: Math.min(index * 45, 180) + 'ms' }}
    aria-label={group.value + ', ' + group.count + ' itens. Ver miniaturas.'}>
    <span className="smart-collection-icon"><Icon size={20} aria-hidden="true" /></span>
    <span className="smart-collection-field">{group.fieldLabel}</span>
    <strong>{group.value}</strong>
    <span className="smart-collection-footer"><span>{group.count} {group.count === 1 ? 'item' : 'itens'}</span><span className="smart-collection-open">Ver acervo <ArrowUpRight size={15} /></span></span>
    <span className="smart-collection-samples" aria-hidden="true">{group.itemNames.map((name, index) => <span key={name + '-' + index}>{name}</span>)}</span>
  </Link>
}
export function SmartCollections({ items, loading = false }: { items: SmartCollectionItem[]; loading?: boolean }) {
  const groups = getSmartCollections(items)
  return <section className="smart-collections" aria-labelledby="smart-collections-title">
    <div className="smart-collections-heading"><div>
      <p className="kicker"><Sparkles size={12} aria-hidden="true" /> ORGANIZAÇÃO AUTOMÁTICA</p>
      <h2 id="smart-collections-title">Organizado <em>automaticamente.</em></h2>
      <p>O Coollects encontra o que suas miniaturas têm em comum.</p>
    </div>{!loading && groups.length > 0 && <span className="smart-collections-total">{groups.length} {groups.length === 1 ? 'grupo' : 'grupos'}</span>}</div>
    {loading ? <div className="smart-collections-loading" role="status" aria-label="Analisando seu acervo"><span /><span /></div>
      : groups.length > 0 ? <div className="smart-collection-grid">{groups.map((group, index) => <SmartCard key={group.id} group={group} index={index} />)}</div>
      : <div className="smart-collections-empty"><span className="smart-empty-spark"><Sparkles size={26} aria-hidden="true" /></span>
        <div><strong>Seu próximo grupo está tomando forma.</strong><p>Quando duas miniaturas compartilharem montadora, fabricante, escala ou série, vamos reuni-las aqui.</p></div>
      </div>}
  </section>
}
