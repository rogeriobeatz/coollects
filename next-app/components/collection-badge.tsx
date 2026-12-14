import { Layers3, Sparkles } from 'lucide-react'

export function CollectionBadge({ automatic = false }: { automatic?: boolean }) {
 const Icon = automatic ? Sparkles : Layers3
 return <span className={'collection-type-badge'+(automatic?' is-automatic-badge':'')} role="img" aria-label={automatic?'Organizada automaticamente pelo Coollects':'Coleção'} title={automatic?'Organizada automaticamente pelo Coollects':'Coleção'}><Icon size={15} aria-hidden="true"/></span>
}
