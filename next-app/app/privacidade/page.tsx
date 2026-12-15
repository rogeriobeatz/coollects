import Link from 'next/link'
import type { Metadata } from 'next'
export const metadata:Metadata={title:'Privacidade'}
export default function PrivacyPage(){
 return <main className="legal-page">
  <Link href="/">← Voltar ao Coollects</Link>
  <h1>Sua privacidade importa</h1>
  <p>O Coollects utiliza seus dados para permitir o acesso à conta, o cadastro de itens e a organização e descoberta de coleções. Esta página explica quais informações são usadas.</p>
  <h2>Informações da conta</h2>
  <p>Utilizamos e-mail para autenticação e recuperação de acesso; ele não aparece em seu perfil público. Nome de exibição, nome de usuário e biografia são visíveis em páginas de perfil.</p>
  <h2>Prévia da primeira miniatura</h2>
  <p>Antes do cadastro, o navegador lê o texto da cartela no próprio aparelho. Ao continuar, a foto, o nome, a marca e a história ficam nesta aba para concluir o cadastro. O rascunho vale por 30 minutos e é removido ao ser recuperado, ao detectar a expiração ou ao encerrar a sessão da aba. Ao criar a conta e confirmar o acesso, o item é salvo no acervo.</p>
  <h2>Coleções e fotografias</h2>
  <p>Confira a visibilidade ao salvar. Itens e coleções podem ser públicos desde a criação. Ao torná-las públicas, os nomes, fotos, marcas, categorias e observações dos itens vinculados poderão ser visualizados por outras pessoas. Você pode alterar a visibilidade ou excluir itens e coleções a qualquer momento. Um item continua público enquanto estiver vinculado a pelo menos uma coleção pública.</p>
  <h2>Conexões e curtidas</h2>
  <p>Os perfis que você segue, seus seguidores e suas curtidas em itens públicos são visíveis para outras pessoas. Itens públicos podem aparecer nos feeds da comunidade. Confira também a visibilidade do próprio item. A vitrine inicial exibe fotos, identificação do perfil e trechos das histórias de miniaturas públicas indicadas pelo proprietário. A indicação pode ser retirada pela ficha da peça. Notificações mostram seguidores e curtidas recebidos; a marcação de leitura fica neste navegador, separada por conta.</p>
  <h2>Serviços usados</h2>
  <p>Utilizamos serviços de autenticação, banco de dados e armazenamento fornecidos pelo Supabase. Se você optar por identificar um item com inteligência artificial, somente a foto principal será enviada à KIE (kie.ai), que a processa com o modelo Google Gemini para produzir sugestões que você deverá revisar antes de salvar. Em alguns casos, a KIE pode armazenar a imagem temporariamente para concluir a análise.</p>
  <p>Para os cards aparecerem mais rápido, o app guarda no seu navegador cópias reduzidas das fotos que você visualiza. Elas ficam apenas neste aparelho e são apagadas quando você sai da conta.</p>
  <h2>Segurança e controle</h2>
  <p>Fotos de coleções privadas são mantidas em armazenamento com regras de acesso, e coleções compartilhadas podem gerar links temporários para exibição das imagens. Ao despublicar, novas consultas deixam de oferecer o conteúdo. Links de fotos já emitidos podem funcionar por até uma hora, e cópias já recebidas por terceiros não são revogadas. Recomendamos não inserir informações sensíveis em nomes, fotografias ou descrições públicas.</p>
  <p>Para suas conquistas, registramos a data do último acesso, a sequência atual e o recorde, os marcos desbloqueados e o acabamento escolhido. O dia segue o horário de Brasília.</p>
  <h2>Seus direitos</h2>
  <p>Você pode editar ou excluir seus itens e coleções nas respectivas páginas. Você pode solicitar a exclusão permanente da conta em Perfil → Editar perfil → Controle da conta, mediante confirmação de senha. Para os demais direitos relacionados aos seus dados, envie um e-mail para <a href="mailto:contato@coollects.com.br">contato@coollects.com.br</a>.</p>
  <p>Última atualização: 14 de dezembro de 2026.</p>
 </main>
}
