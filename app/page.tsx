import {actor} from '@/lib/auth';import {isDemo} from '@/lib/store';import {redirect} from 'next/navigation';import Workspace from './workspace';
export const dynamic='force-dynamic';
export default async function Page(){const user=await actor();if(!user)redirect('/login');return <Workspace initialActor={user} demo={isDemo()}/>}
