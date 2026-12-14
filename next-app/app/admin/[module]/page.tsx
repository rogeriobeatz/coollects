import Link from 'next/link'
import {ArrowLeft,Construction} from 'lucide-react'
import {AuthGate} from '@/components/auth-gate'
import styles from '../admin-panel.module.css'
const labels:Record<string,string>={catalogo:'Catálogo',colecoes:'Coleções',comunidade:'Comunidade',ia:'Inteligência artificial'}
function ModuleNotice({userId,module}:{userId:string;module:string}){return <main className={styles.shell}><Link href="/admin" className={styles.exit}><ArrowLeft size={15}/> Painel administrativo</Link><section className={styles.denied}><Construction size={34}/><h1>{labels[module]||'Módulo administrativo'}</h1><p>Este módulo está no planejamento de implantação. A estrutura central de permissões já está ativa; as ferramentas específicas serão liberadas após validação.</p><Link href="/admin">Voltar ao painel</Link></section></main>}
export default async function AdminModulePage({params}:{params:Promise<{module:string}>}){const {module}=await params;return <AuthGate>{userId=><ModuleNotice userId={userId} module={module}/>}</AuthGate>}
