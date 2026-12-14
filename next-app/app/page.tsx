import { HomeEntry } from '@/components/home-entry'
export default function HomePage(){
 return <HomeEntry aiEnabled={Boolean(process.env.GEMINI_API_KEY)}/>
}
