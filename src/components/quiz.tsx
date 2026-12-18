'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Brain, Check, ChevronLeft, CircleHelp, LoaderCircle, MessageCircle, RotateCcw, Send, Sparkles, Trophy, X } from 'lucide-react';
import { useApp } from './context';
import { PageHeading } from './ui';
import { buildQuiz, type QuizQuestion } from '@/lib/quiz';
import { askQuizAssistant } from '@/lib/quiz-ai.functions';

type ChatMessage = { role: 'user' | 'assistant'; content: string };

function shuffled<T,>(items: T[]): T[] { return [...items].sort(() => Math.random() - 0.5); }

export function QuizView() {
  const { data } = useApp();
  const questions = useMemo(() => buildQuiz(data), [data]);
  const [round, setRound] = useState<QuizQuestion[]>(() => questions.slice(0, Math.min(8, questions.length)));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [chat, setChat] = useState<ChatMessage[]>([{ role: 'assistant', content: 'هلا بيك! آني مساعد المسابقة. اسألني عن الفرق واللاعبين والبطولات والنتائج والتشكيلات والأرشيف والأخبار والانتقالات المكتملة. أجاوبك من المعلومات المسجلة بالموقع وباللهجة العراقية ⚽' }]);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [activeTab, setActiveTab] = useState<'quiz' | 'assistant'>('quiz');
  const [chatError, setChatError] = useState('');
  const chatEnd = useRef<HTMLDivElement>(null);
  const current = round[questionIndex];
  const complete = questionIndex >= round.length;

  useEffect(() => { chatEnd.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' }); }, [chat, sending]);
  useEffect(() => {
    if (questionIndex === 0 && !selected) setRound(questions.slice(0, Math.min(8, questions.length)));
  }, [questions, questionIndex, selected]);

  function choose(option: string) {
    if (selected || !current) return;
    setSelected(option);
    if (option === current.answer) setScore(value => value + 1);
  }

  function next() {
    setSelected(null);
    setQuestionIndex(value => value + 1);
  }

  function restart() {
    setRound(shuffled(questions).slice(0, Math.min(8, questions.length)));
    setQuestionIndex(0);
    setSelected(null);
    setScore(0);
  }

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || sending) return;
    const nextChat = [...chat, { role: 'user' as const, content: text }];
    setChat(nextChat);
    setPrompt('');
    setSending(true);
    setChatError('');
    try {
      const answer = await askQuizAssistant({ data: nextChat.slice(-10) });
      setChat(previous => [...previous, { role: 'assistant', content: answer }]);
    } catch (error) {
      setChatError(error instanceof Error ? error.message : 'صار خلل بالاتصال. جرّب مرة ثانية.');
      setChat(previous => previous.slice(0, -1));
      setPrompt(text);
    } finally { setSending(false); }
  }

  return <div className="space-y-6 max-w-6xl mx-auto">
    <PageHeading eyebrow="تحدّى معلوماتك الكروية" title="مسابقة المنار" description="أسئلة تتحدّث من نتائج وإحصاءات المنصة، وياها معلومات كروية ومساعد يفهم اللهجة العراقية."><span className="badge badge-gold"><Trophy size={14} />العب وتعلّم</span></PageHeading>

    <div className="space-y-5">
      <div className="tabs p-1.5 panel flex gap-2" role="tablist" aria-label="أقسام المسابقة">
        <button type="button" role="tab" aria-selected={activeTab === 'quiz'} aria-controls="quiz-panel" className={`tab flex-1 justify-center ${activeTab === 'quiz' ? 'active' : ''}`} onClick={() => setActiveTab('quiz')}><Brain size={16} />المسابقة</button>
        <button type="button" role="tab" aria-selected={activeTab === 'assistant'} aria-controls="assistant-panel" className={`tab flex-1 justify-center ${activeTab === 'assistant' ? 'active' : ''}`} onClick={() => setActiveTab('assistant')}><MessageCircle size={16} />محادثة المساعد</button>
      </div>
      <section id="quiz-panel" role="tabpanel" aria-label="تحدي المعلومات" hidden={activeTab !== 'quiz'} className="panel overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-600/30 bg-gradient-to-l from-mint/10 via-transparent to-transparent">
          <div className="flex items-center gap-3"><div className="w-11 h-11 rounded-xl bg-mint/15 flex items-center justify-center mint"><Brain size={23} /></div><div className="flex-1"><h2 className="panel-title">تحدي المعلومات</h2><p className="text-[11px] muted mt-1">أسئلة عن بيانات المنصة ومعلومات كرة القدم</p></div><span className="badge badge-muted">{Math.min(questionIndex + (selected ? 1 : 0), round.length)} / {round.length}</span></div>
          <div className="h-1.5 rounded-full bg-slate-700/50 mt-5 overflow-hidden"><div className="h-full bg-mint transition-all" style={{ width: `${round.length ? Math.min(100, questionIndex / round.length * 100) : 0}%` }} /></div>
        </div>
        <div className="p-5 sm:p-6">
          {complete ? <div className="text-center py-7"><div className="w-16 h-16 rounded-2xl bg-gold/10 text-gold grid place-items-center mx-auto mb-4"><Award size={32} /></div><h3 className="text-xl font-black">خلص التحدي!</h3><p className="muted mt-2">جاوبت صح على <strong className="gold">{score}</strong> من {round.length} سؤال.</p><p className="text-xs mint mt-3">{score === round.length && round.length ? 'كفو عليك، بطل المسابقة! 🏆' : score >= Math.ceil(round.length / 2) ? 'أداء خوش، كمّل وزيد معلوماتك!' : 'مو مشكلة، المرة الجاية أحسن. جرّب مرة ثانية!'}</p><button className="btn btn-primary mt-6" onClick={restart}><RotateCcw size={15} />جولة جديدة</button></div> : current ? <>
            <div className="flex items-center justify-between gap-3 mb-4"><span className="badge badge-green"><Sparkles size={12} />{current.category}</span><span className="text-[11px] muted">نقاطك: <b className="gold">{score}</b></span></div>
            <h3 className="text-base sm:text-lg font-black leading-8 mb-5">{current.prompt}</h3>
            <div className="grid sm:grid-cols-2 gap-2.5">{current.options.map((option, index) => {
              const isCorrect = option === current.answer;
              const isPicked = option === selected;
              const stateClass = !selected ? 'border-slate-600/50 hover:border-mint/60 hover:bg-mint/5' : isCorrect ? 'border-emerald-400/70 bg-emerald-400/10 text-emerald-300' : isPicked ? 'border-red-400/70 bg-red-400/10 text-red-300' : 'border-slate-700/40 opacity-65';
              return <button key={`${current.id}-${option}-${index}`} disabled={Boolean(selected)} onClick={() => choose(option)} className={`text-right p-3.5 rounded-xl border transition-colors text-sm font-bold flex gap-3 items-center ${stateClass}`}><span className="w-7 h-7 shrink-0 rounded-lg bg-slate-700/40 grid place-items-center text-[10px]">{selected && isCorrect ? <Check size={15} /> : selected && isPicked ? <X size={15} /> : String.fromCharCode(1571 + index)}</span>{option}</button>;
            })}</div>
            {selected && <div className={`mt-4 rounded-xl p-3.5 text-xs leading-6 ${selected === current.answer ? 'bg-emerald-400/10 text-emerald-200' : 'bg-gold/10 text-gold'}`}><strong>{selected === current.answer ? 'إجابة صحيحة! أحسنت 👏' : `مو هيچ، الجواب الصحيح: ${current.answer}`}</strong><p className="mt-1 opacity-90">{current.explanation}</p></div>}
            {selected && <button className="btn btn-primary mt-5 w-full sm:w-auto" onClick={next}>{questionIndex + 1 === round.length ? 'النتيجة' : 'السؤال التالي'}<ChevronLeft size={15} /></button>}
          </> : <div className="text-center py-10"><CircleHelp className="mint mx-auto mb-3" size={30} /><p className="text-sm font-bold">ماكو أسئلة جاهزة هسه.</p><p className="text-xs muted mt-2">أضف مباريات ونتائج للمنصة حتى تتحدث أسئلة المسابقة.</p></div>}
        </div>
        <div className="px-5 py-3 border-t border-slate-600/30 text-[10px] muted flex items-center gap-2"><Sparkles size={12} className="gold" />أسئلة النتائج والإحصاءات مبنية على البيانات المسجلة حالياً، وتتحدث مع تحديث الموقع.</div>
      </section>

      <section id="assistant-panel" role="tabpanel" aria-label="محادثة مساعد المسابقة" hidden={activeTab !== 'assistant'} className="panel overflow-hidden flex flex-col min-h-[540px] max-h-[760px]">
        <div className="p-5 border-b border-slate-600/30 flex items-center gap-3"><div className="w-10 h-10 rounded-xl bg-gold/10 text-gold grid place-items-center"><MessageCircle size={20} /></div><div className="flex-1"><h2 className="panel-title">اسأل مساعد المسابقة</h2><p className="text-[10px] muted mt-1">يفهم العراقي ويحچي وياك عن كرة القدم وبيانات المنصة</p></div><span className="w-2 h-2 rounded-full bg-emerald-400" title="المساعد متاح" /> </div>
        <div className="chat-bubbles flex-1 min-h-0">
          {chat.map((message, index) => <div key={`${index}-${message.role}`} className={`max-w-[88%] rounded-2xl p-3.5 text-sm leading-7 whitespace-pre-wrap ${message.role === 'user' ? 'mr-auto bg-emerald-800/40 border border-emerald-500/20 rounded-bl-md' : 'ml-auto bg-slate-800/70 border border-slate-600/30 rounded-br-md'}`}><span className="block text-[9px] font-black mb-1 opacity-70">{message.role === 'user' ? 'إنت' : 'مساعد المنار'}</span>{message.content}</div>)}
          {sending && <div className="ml-auto rounded-2xl rounded-br-md p-3 bg-slate-800/70 text-xs muted flex items-center gap-2"><LoaderCircle size={14} className="animate-spin" />دا أفكر بجواب إلك…</div>}
          {chatError && <p className="text-xs text-red-300 text-center" role="alert">{chatError}</p>}
          <div ref={chatEnd} />
        </div>
        <form onSubmit={sendMessage} className="p-3 border-t border-slate-600/30 flex gap-2"><textarea className="input min-h-11 max-h-28 resize-y flex-1" value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="اكتب سؤالك باللهجة العراقية…" aria-label="رسالة لمساعد المسابقة" maxLength={700} rows={1} /><button className="btn btn-primary !px-3" type="submit" disabled={sending || !prompt.trim()} aria-label="إرسال السؤال">{sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}</button></form>
        <p className="px-4 pb-3 text-[9px] muted">المساعد يجاوب من المعلومات المسجلة، وقد لا تتوفر إجابة إذا البيانات ناقصة.</p>
      </section>
    </div>
  </div>;
}
