import { useState } from 'react';
import Link from '@/lib/next-shims/link';
import { Award, CalendarDays, Flag, Search, Shield, Trophy, UserRound } from 'lucide-react';
import { useApp } from './context';
import { PageHeading, EmptyState } from './ui';
import { TeamCrest } from './ui';
import { arabicDate } from '@/lib/stats';

type StaffTab = 'coaches' | 'referees';

function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ar');
}

export function StaffDirectory() {
  const { data } = useApp();
  const [tab, setTab] = useState<StaffTab>('coaches');
  const [search, setSearch] = useState('');
  const publicTeams = data.teams.filter(team => team.approved || data.me?.role === 'super');
  const grouped = new Map<string, { name: string; teams: typeof data.teams }>();
  for (const team of publicTeams) {
    const name = team.manager?.trim();
    if (!name) continue;
    const key = normalizeName(name);
    const item = grouped.get(key) ?? { name, teams: [] };
    item.teams.push(team);
    grouped.set(key, item);
  }
  const coaches = [...grouped.entries()].map(([key, value]) => ({ ...value, id: value.teams[0].id, key }));
  const q = search.trim().toLocaleLowerCase('ar');
  const filteredCoaches = coaches.filter(item => !q || item.name.toLocaleLowerCase('ar').includes(q) || item.teams.some(team => team.name.toLocaleLowerCase('ar').includes(q)));
  const filteredReferees = data.referees.filter(item => !q || item.name.toLocaleLowerCase('ar').includes(q) || item.leagueName.toLocaleLowerCase('ar').includes(q));

  return <div className="space-y-5 max-w-6xl mx-auto">
    <PageHeading eyebrow="الوجوه التي تصنع المنافسة" title="الأجهزة الفنية والحكام" description="تعرّف على مدربي الفرق وطاقم التحكيم وسجل مشاركاتهم في مباريات المنار." />
    <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
      <div className="tabs" role="tablist" aria-label="طاقم البطولة">
        <button type="button" role="tab" aria-selected={tab === 'coaches'} className={`tab ${tab === 'coaches' ? 'active' : ''}`} onClick={() => setTab('coaches')}><Shield size={15} />الأجهزة الفنية ({coaches.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'referees'} className={`tab ${tab === 'referees' ? 'active' : ''}`} onClick={() => setTab('referees')}><Flag size={15} />الحكام ({data.referees.length})</button>
      </div>
      <label className="relative block w-full sm:max-w-xs">
        <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 muted" />
        <input className="input !pr-9" value={search} onChange={event => setSearch(event.target.value)} placeholder="ابحث بالاسم أو الفريق" aria-label="بحث عن المدرب أو الحكم" />
      </label>
    </div>

    {tab === 'coaches' ? filteredCoaches.length ? <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {filteredCoaches.map(person => <Link key={person.key} href={`/staff/coach/${person.id}`} className="panel p-5 hover:border-mint/50 transition-colors block">
        <div className="flex items-start gap-3"><span className="w-12 h-12 rounded-xl bg-mint/10 text-mint grid place-items-center shrink-0"><UserRound size={23} /></span><div className="min-w-0"><h2 className="font-bold">{person.name}</h2><p className="text-xs muted mt-1">الجهاز الفني · {person.teams.length} {person.teams.length === 1 ? 'فريق' : 'فرق'}</p></div></div>
        <div className="mt-4 flex flex-wrap gap-2">{person.teams.map(team => <span key={team.id} className="badge badge-muted"><TeamCrest team={team} size={16} />{team.name}</span>)}</div>
        <span className="text-xs mint mt-4 block">عرض الملف وسجل الفريق ←</span>
      </Link>)}
    </div> : <EmptyState icon={UserRound} title="لا توجد أسماء للأجهزة الفنية بعد" description="تظهر هنا أسماء المسؤولين المسجلة في بيانات الفرق." />
      : filteredReferees.length ? <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredReferees.map(referee => {
          const matches = data.matches.filter(match => match.refereeId === referee.id || match.referee === referee.name || (Array.isArray(match.refereeNames) && match.refereeNames.includes(referee.name)));
          const finished = matches.filter(match => match.status === 'finished').length;
          return <Link key={referee.id} href={`/staff/referee/${referee.id}`} className="panel p-5 hover:border-mint/50 transition-colors block">
            <div className="flex items-start gap-3"><span className="w-12 h-12 rounded-xl bg-gold/10 text-gold grid place-items-center shrink-0 overflow-hidden">{referee.photo ? <img src={referee.photo} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" /> : <Flag size={22} />}</span><div className="min-w-0"><h2 className="font-bold">{referee.name}</h2><p className="text-xs muted mt-1">{referee.officialStatus === 'assistant' ? 'حكم مساعد' : referee.officialStatus === 'var' ? 'حكم تقنية الفيديو' : 'حكم ساحة'}{referee.badgeNumber ? ` · ${referee.badgeNumber}` : ''}</p></div></div>
            <div className="mt-4 flex gap-3 text-xs muted"><span className="inline-flex items-center gap-1"><CalendarDays size={14} />{matches.length} تكليف</span><span className="inline-flex items-center gap-1"><Trophy size={14} />{finished} مباراة منتهية</span></div>
            <span className="text-xs mint mt-4 block">عرض ملف الحكم وسجل المباريات ←</span>
          </Link>;
        })}
      </div> : <EmptyState icon={Flag} title="لا توجد أسماء حكام بعد" description="تُضاف أسماء الحكام من لوحة المطور وتظهر هنا تلقائياً." />}
  </div>;
}

export function StaffProfile({ role, id }: { role: string; id: number }) {
  const { data } = useApp();
  if (role === 'coach') {
    const team = data.teams.find(item => item.id === id && (item.approved || data.me?.role === 'super'));
    if (!team?.manager?.trim()) return <EmptyState title="الملف غير موجود" description="تأكد من صحة الرابط أو من تسجيل اسم المدرب في بيانات الفريق." />;
    const coachKey = normalizeName(team.manager);
    const teams = data.teams.filter(item => (item.approved || data.me?.role === 'super') && normalizeName(item.manager || '') === coachKey);
    const ids = new Set(teams.map(item => item.id));
    const matches = data.matches.filter(match => ids.has(match.homeId) || ids.has(match.awayId)).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)).slice(0, 20);
    const wins = matches.filter(match => match.status === 'finished' && teams.some(t => (t.id === match.homeId && match.homeScore > match.awayScore) || (t.id === match.awayId && match.awayScore > match.homeScore))).length;
    return <div className="space-y-5 max-w-5xl mx-auto">
      <Link href="/staff" className="text-sm mint">← العودة إلى الأجهزة الفنية والحكام</Link>
      <section className="panel p-6 sm:p-8"><div className="flex items-center gap-4"><span className="w-16 h-16 rounded-2xl bg-mint/10 text-mint grid place-items-center"><UserRound size={32} /></span><div><p className="tagline">الملف الفني</p><h1 className="text-2xl font-black">{team.manager}</h1><p className="muted text-sm mt-1">مدرب / مسؤول فني · {teams.length} فريق</p></div></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-6">{[[teams.length, 'فرق مرتبط بها'], [matches.length, 'مباريات الفرق الأخيرة'], [wins, 'انتصارات ظاهرة']].map(([value, label]) => <div key={String(label)} className="panel p-4 text-center"><strong className="block text-2xl mint">{value}</strong><span className="text-xs muted">{label}</span></div>)}</div>
      </section>
      <section className="panel p-5"><h2 className="panel-title mb-4"><Shield size={17} className="mint" />الفرق</h2><div className="flex flex-wrap gap-3">{teams.map(item => <Link key={item.id} href={`/teams/${item.id}`} className="badge badge-muted"><TeamCrest team={item} size={20} />{item.name}</Link>)}</div></section>
      <StaffMatchList matches={matches} />
    </div>;
  }
  if (role === 'referee') {
    const referee = data.referees.find(item => item.id === id);
    if (!referee) return <EmptyState title="ملف الحكم غير موجود" description="تأكد من صحة الرابط أو من تسجيل الحكم في طاقم البطولة." />;
    const matches = data.matches.filter(match => match.refereeId === id || match.referee === referee.name || (Array.isArray(match.refereeNames) && match.refereeNames.includes(referee.name))).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
    const finished = matches.filter(match => match.status === 'finished').length;
    return <div className="space-y-5 max-w-5xl mx-auto">
      <Link href="/staff" className="text-sm mint">← العودة إلى الأجهزة الفنية والحكام</Link>
      <section className="panel p-6 sm:p-8"><div className="flex items-center gap-4"><span className="w-16 h-16 rounded-2xl bg-gold/10 text-gold grid place-items-center overflow-hidden">{referee.photo ? <img src={referee.photo} alt={referee.name} className="w-full h-full object-cover" /> : <Flag size={30} />}</span><div><p className="tagline">سجل طاقم التحكيم</p><h1 className="text-2xl font-black">{referee.name}</h1><p className="muted text-sm mt-1">{referee.officialStatus === 'assistant' ? 'حكم مساعد' : referee.officialStatus === 'var' ? 'حكم تقنية الفيديو' : 'حكم ساحة'}{referee.badgeNumber ? ` · رقم الشارة ${referee.badgeNumber}` : ''}</p><p className="text-xs muted mt-1">{referee.leagueName}</p></div></div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-6">{[[matches.length, 'تكليفات'], [finished, 'مباريات منتهية'], [matches.length - finished, 'قادمة / جارية']].map(([value, label]) => <div key={String(label)} className="panel p-4 text-center"><strong className="block text-2xl gold">{value}</strong><span className="text-xs muted">{label}</span></div>)}</div>
      </section>
      <StaffMatchList matches={matches} />
    </div>;
  }
  return <EmptyState title="نوع الملف غير معروف" description="اختر ملفاً من قائمة الأجهزة الفنية والحكام." />;
}

function StaffMatchList({ matches }: { matches: ReturnType<typeof useApp>['data']['matches'] }) {
  const { data } = useApp();
  return <section className="panel p-5"><h2 className="panel-title mb-3"><Award size={17} className="gold" />سجل المباريات</h2>{matches.length ? <div className="divide-y divide-slate-700/50">{matches.map(match => {
    const home = data.teams.find(team => team.id === match.homeId);
    const away = data.teams.find(team => team.id === match.awayId);
    return <Link key={match.id} href={`/matches/${match.id}`} className="py-3 flex items-center justify-between gap-3 text-sm hover:text-mint"><span className="min-w-0"><span className="block font-semibold">{home?.name || 'فريق'} × {away?.name || 'فريق'}</span><span className="text-xs muted">{match.date ? arabicDate(match.date) : 'موعد غير محدد'} · {match.status === 'finished' ? 'منتهية' : match.status === 'live' ? 'مباشر' : 'قادمة'}</span></span><strong className="font-mono whitespace-nowrap">{match.status === 'scheduled' ? match.time : `${match.homeScore} – ${match.awayScore}`}</strong></Link>;
  })}</div> : <p className="muted text-sm py-5 text-center">لا توجد مباريات مسجلة لهذا الملف بعد.</p>}</section>;
}
