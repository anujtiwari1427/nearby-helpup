import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { 
  Search, 
  MapPin, 
  Plus, 
  Sparkles, 
  AlertTriangle, 
  SlidersHorizontal,
  Mic,
  MicOff,
  Compass,
  ArrowRight,
  Users,
  Calendar,
  X,
  Volume2
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import GlassCard from '../components/common/GlassCard';
import { WeatherWidget } from '../components/widgets/WeatherWidget';

export const Home: React.FC = () => {
  const { user } = useAuth();
  
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamVal = searchParams.get('search') || '';

  // States
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(searchParamVal);
  const [searchAlternatives, setSearchAlternatives] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(searchParams.get('category'));
  const [selectedType, setSelectedType] = useState<string>('all');
  const [radius, setRadius] = useState<number>(5.0); // km
  const [isAiParsed, setIsAiParsed] = useState(false);


  // Recommendations and trending states
  const [recListings, setRecListings] = useState<any[]>([]);
  const [recCommunities, setRecCommunities] = useState<any[]>([]);
  const [recEvents, setRecEvents] = useState<any[]>([]);

  const recognitionRef = React.useRef<any>(null);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('Listening...');

  const categories = [
    { name: 'Electronics', emoji: '💻' },
    { name: 'Fashion', emoji: '👕' },
    { name: 'Books', emoji: '📚' },
    { name: 'Gaming', emoji: '🎮' },
    { name: 'Sports', emoji: '⚽' },
    { name: 'Furniture', emoji: '🪑' },
    { name: 'Medical', emoji: '🩺' },
    { name: 'Education', emoji: '🎓' },
    { name: 'Services', emoji: '🛠️' }
  ];

  useEffect(() => { setSearchQuery(searchParamVal); }, [searchParamVal]);

  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setFailed(false);
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const data = await api.listings.getAll({
          type: selectedType === 'all' ? undefined : selectedType,
          category: selectedCategory || undefined,
          search: searchQuery.trim() || undefined,
          lat: user?.location_lat ?? undefined,
          lon: user?.location_lon ?? undefined,
          radius,
        }, signal);
        if (!signal.aborted) setListings(data);
      } catch {
        if (!signal.aborted) { setFailed(true); setListings([]); }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, searchQuery ? 300 : 120);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [selectedCategory, selectedType, radius, searchQuery, user?.location_lat, user?.location_lon, retry]);

  // Fetch AI Recommendations
  const fetchRecommendations = async () => {
    try {
      const data = await api.ai.getRecommendations();
      setRecListings(data.recommended_listings || []);
      setRecCommunities(data.recommended_communities || []);
      setRecEvents(data.recommended_events || []);
    } catch (err) {
      console.error('Failed to fetch recommendations', err);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [user]);

  // Load AI suggested search alternatives when user searches
  useEffect(() => {
    let current = true;
    setSearchAlternatives([]);
    if (searchQuery.trim().length < 3) {
      setSearchAlternatives([]);
      return;
    }
    
    const fetchAlternatives = async () => {
      try {
        const res = await api.ai.getAlternatives(searchQuery);
        if (current) setSearchAlternatives(res.alternatives || []);
      } catch (err) {
        console.error('Failed to fetch search alternatives', err);
      }
    };

    const delayDebounce = setTimeout(() => {
      if (searchQuery.length > 2) {
        fetchAlternatives();
      }
    }, 600);

    return () => { current = false; clearTimeout(delayDebounce); };
  }, [searchQuery]);

  // Parse search using natural language parsing
  const handleNaturalLanguageSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      const res = await api.ai.parseSearch(searchQuery);
      if (res.type && res.type !== 'all') {
        setSelectedType(res.type);
      }
      if (res.category) {
        setSelectedCategory(res.category);
      }
      if (res.search) {
        setSearchQuery(res.search);
      }
      setIsAiParsed(true);
    } catch (err) {
      console.error('AI search parsing failed', err);
    }
  };

  useEffect(() => () => recognitionRef.current?.abort(), []);
  const stopVoiceSearch = () => {
    const active = recognitionRef.current;
    recognitionRef.current = null;
    active?.abort();
    setVoiceRecording(false);
  };
  const startVoiceSearch = () => {
    const Speech = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setVoiceRecording(true);
    setVoiceStatus('Listening…');
    if (!Speech) { setVoiceStatus('Voice search unavailable. Type your search instead.'); return; }
    try {
      const recognizer = new Speech();
      recognitionRef.current = recognizer;
      recognizer.lang = 'en-IN';
      recognizer.onresult = (event: any) => {
        if (recognitionRef.current !== recognizer) return;
        const transcript = event.results[0][0].transcript;
        setSearchQuery(transcript);
        setSearchParams({ search: transcript }, { replace: true });
        stopVoiceSearch();
      };
      recognizer.onerror = recognizer.onend = () => {
        if (recognitionRef.current === recognizer) setVoiceStatus('No speech received. Try again or type your search.');
      };
      recognizer.start();
    } catch { setVoiceStatus('Microphone unavailable. Type your search instead.'); }
  };

  // Countdown timer helper for Emergency listings
  const [currentTime, setCurrentTime] = useState(new Date().getTime());
  useEffect(() => {
    if (!listings.some(item => item.is_emergency && item.status === "active")) return;
    const timer = setInterval(() => {
      setCurrentTime(new Date().getTime());
    }, 1000);
    return () => clearInterval(timer);
  }, [listings]);

  const getCountdown = (expiresAtStr: string) => {
    const expiresAt = new Date(expiresAtStr).getTime();
    const diff = expiresAt - currentTime;
    if (diff <= 0) return 'Expired';
    
    const hrs = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secs = Math.floor((diff % (1000 * 60)) / 1000);
    
    return `${hrs}h ${mins}m ${secs}s`;
  };

  const activeEmergencies = listings.filter(l => l.is_emergency && l.status === 'active');
  const regularListings = listings.filter(l => !l.is_emergency);

  const getTypeBadgeColor = (type: string) => {
    const mapping: Record<string, string> = {
      borrow: 'bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400',
      lend: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400',
      barter: 'bg-purple-50 text-purple-600 dark:bg-purple-950/30 dark:text-purple-400',
      donate: 'bg-amber-50 text-amber-600 dark:bg-amber-950/30 dark:text-amber-400',
      service: 'bg-teal-50 text-teal-600 dark:bg-teal-950/30 dark:text-teal-400'
    };
    return mapping[type.toLowerCase()] || 'bg-slate-50 text-slate-650';
  };

  return (
    <div className="flex-1 p-6 md:p-8 max-w-7xl mx-auto flex flex-col gap-6 md:gap-8 pb-20 w-full">
      
      {/* Voice Recording Modal */}
      {voiceRecording && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md animate-fade-in">
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-white/40 dark:border-slate-800/40 p-8 rounded-3xl flex flex-col items-center gap-6 max-w-sm w-full text-center shadow-2xl animate-scale-in">
            <button className="self-end text-slate-400 hover:text-slate-600 transition-colors" aria-label="Close voice search" onClick={stopVoiceSearch}>
              <X className="h-5 w-5" />
            </button>
            <div className="relative h-20 w-20">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-rose-500/20 to-rose-500/5 animate-ping" />
              <div className="absolute inset-1 rounded-full bg-gradient-to-br from-rose-500/15 to-rose-500/5 animate-pulse" />
              <div className="relative h-full w-full bg-gradient-to-br from-rose-100 to-rose-50 dark:from-rose-950/40 dark:to-rose-950/20 rounded-full flex items-center justify-center">
                <Mic className="h-8 w-8 text-rose-500" />
              </div>
            </div>
            <div>
              <h4 className="text-sm font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent dark:from-white dark:to-slate-300">{voiceStatus}</h4>
              <p className="text-[10px] text-slate-400 mt-1">Close to return to search</p>
            </div>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Hello, <span className="bg-gradient-to-r from-indigo-600 via-purple-500 to-pink-500 bg-clip-text text-transparent animate-gradient bg-[length:200%_200%]">{user?.name || 'Neighbor'}</span> 👋
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Find items, events and requests near you.
          </p>
        </div>
        <Link
          to="/create-listing"
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 px-5 py-3 text-xs font-bold text-white hover:from-indigo-500 hover:to-purple-500 shadow-lg shadow-indigo-500/20 dark:shadow-indigo-500/10 transition-all duration-300 w-full sm:w-auto hover:-translate-y-[1px] hover:shadow-xl hover:shadow-indigo-500/25"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>New Share / Request</span>
        </Link>
      </div>

      {/* Search Input Container */}
      <div className="flex flex-col gap-4">
        <div className="flex gap-2 max-w-3xl w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search nearby listings"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchParams({ search: e.target.value }, { replace: true });
                if (isAiParsed) setIsAiParsed(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNaturalLanguageSearch();
              }}
              className="h-11 w-full rounded-xl bg-white pl-11 pr-12 text-xs outline-none border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:bg-slate-900 dark:border-slate-850 dark:text-white dark:focus:bg-slate-950 transition-all duration-200 shadow-sm"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSearchParams({});
                  setIsAiParsed(false);
                }}
                className="absolute right-12 top-3.5 text-[10px] font-bold text-slate-400 hover:text-slate-650"
              >
                Clear
              </button>
            )}
            <button
              onClick={startVoiceSearch}
              className="absolute right-4 top-3 text-slate-450 hover:text-indigo-500"
              title="Voice Search"
            >
              <Mic className="h-4.5 w-4.5" />
            </button>
          </div>
          <button
            onClick={handleNaturalLanguageSearch}
            className="rounded-xl bg-slate-900 dark:bg-slate-800 text-white font-bold px-4 py-3 text-xs flex items-center gap-1 hover:bg-slate-850 transition-all"
          >
            <Sparkles className="h-4 w-4 text-indigo-400" />
            <span>AI Ask</span>
          </button>
        </div>

        {/* AI Parsed Search Badge */}
        {isAiParsed && (
          <div className="flex items-center gap-2 text-[10px] font-bold text-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 px-3 py-1 rounded-lg w-fit border border-indigo-100/20 animate-pulse">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            <span>Search parsed automatically by Nearby HelpUp AI engine</span>
          </div>
        )}

        {/* AI Suggested search alternatives */}
        {searchAlternatives.length > 0 && (
          <div className="flex flex-col gap-2 p-4 bg-indigo-50/10 border border-indigo-100/30 rounded-2xl dark:border-indigo-950/20 dark:bg-indigo-950/15 max-w-3xl">
            <div className="flex items-center gap-1.5 text-[9px] text-indigo-500 dark:text-indigo-400 font-extrabold uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Related Search Alternatives</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {searchAlternatives.map((alt) => (
                <button
                  key={alt}
                  onClick={() => {
                    setSearchQuery(alt);
                    setSearchParams({ search: alt });
                  }}
                  className="rounded-full px-3.5 py-1.5 text-[10px] font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 transition-all cursor-pointer shadow-sm whitespace-nowrap"
                >
                  {alt}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Emergency Broadcast Feed */}
      {activeEmergencies.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-rose-500 font-bold text-sm">
            <AlertTriangle className="h-5 w-5 animate-bounce" />
            <span>Active Nearby Emergencies</span>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {activeEmergencies.map((item) => (
              <div 
                key={item.id}
                className="relative rounded-2xl border border-rose-200/40 bg-gradient-to-br from-rose-50/40 to-white/80 p-5 dark:border-rose-950/30 dark:from-rose-950/15 dark:to-slate-950/50 flex flex-col gap-3 overflow-hidden shadow-sm hover:shadow-lg hover:shadow-rose-500/5 transition-all duration-300 emergency-pulse"
              >
                <div className="absolute right-4 top-4 rounded-full bg-gradient-to-r from-rose-500 to-rose-600 px-3 py-1 text-[9px] font-bold text-white uppercase tracking-wider animate-pulse shadow-md shadow-rose-500/20">
                  Timer: {getCountdown(item.expires_at)}
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🚨</span>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h4>
                    <span className="text-[9px] bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-455 px-2 py-0.5 rounded font-bold uppercase mt-1 inline-block">
                      {item.category}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
                <div className="flex items-center justify-between border-t border-rose-100/50 dark:border-rose-950/20 pt-3">
                  <div className="flex items-center gap-2">
                    <img src={item.owner.profile_photo} alt="" className="h-5 w-5 rounded-full object-cover bg-slate-50" />
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{item.owner.name}</span>
                  </div>
                  <Link
                    to={`/listing/${item.id}`}
                    className="rounded-full bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-500 text-white text-[10px] font-bold px-4 py-1.5 transition-all shadow-md shadow-rose-500/20 hover:shadow-lg hover:shadow-rose-500/25"
                  >
                    Respond Instantly
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 text-sm">
        {user?.location_lat != null && user?.location_lon != null ? <>
          <label htmlFor="radius">Within {radius} km</label>
          <input id="radius" type="range" min="0.1" max="10" step="0.1" value={radius}
            className="w-1/2 max-w-xs accent-brand-600" onChange={e => setRadius(Number(e.target.value))} />
        </> : <p>Showing all areas. Set your location above to filter by distance.</p>}
      </div>

      {/* Horizontal Scroll Category Selector */}
      <div className="flex flex-col gap-3">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-450">Browse Categories</span>
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-none">
          <button
            aria-pressed={selectedCategory === null} onClick={() => setSelectedCategory(null)}
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition-all duration-300 border ${
              selectedCategory === null
                ? 'bg-gradient-to-r from-indigo-600 to-purple-500 text-white border-transparent shadow-md shadow-indigo-500/20'
                : 'bg-white border-slate-200/50 text-slate-700 hover:bg-slate-50 hover:border-indigo-200/30 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-350 dark:hover:bg-slate-850'
            }`}
          >
            All Items 📦
          </button>
          {categories.map((c) => (
            <button
              key={c.name}
              aria-pressed={selectedCategory === c.name} onClick={() => setSelectedCategory(c.name)}
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition-all duration-300 border ${
                selectedCategory === c.name
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-500 text-white border-transparent shadow-md shadow-indigo-500/20'
                  : 'bg-white border-slate-200/50 text-slate-700 hover:bg-slate-50 hover:border-indigo-200/30 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-350 dark:hover:bg-slate-850'
              }`}
            >
              {c.name} {c.emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Dashboard Feed Grid */}
      <div className="grid lg:grid-cols-3 gap-6 md:gap-8 items-start">
        
        {/* Left main feed (Active listings list) */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 gap-3">
            <div className="flex items-center gap-1.5 text-slate-900 dark:text-white font-extrabold text-sm">
              <SlidersHorizontal className="h-4.5 w-4.5 text-slate-450" />
              <span>Hyperlocal Community Feed</span>
            </div>
            
            {/* Filter buttons */}
            <div className="flex items-center gap-1 bg-slate-100/60 p-1 rounded-xl dark:bg-slate-900 w-full sm:w-auto overflow-x-auto">
              {['all', 'borrow', 'lend', 'barter', 'donate', 'service'].map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedType(t)}
                  className={`rounded-lg px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-wider whitespace-nowrap transition-all ${
                    selectedType === t
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                      : 'text-slate-550 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Listings List */}
          {failed ? (
            <div role="alert" className="rounded-2xl border p-6">
              Couldn’t load listings.
              <button className="ml-3 underline" onClick={() => setRetry(n => n + 1)}>Retry</button>
            </div>
          ) : loading ? (
            <div className="flex flex-col gap-4">
              {[1, 2].map((n) => (
                <div key={n} className="h-48 w-full bg-white dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 animate-skeleton" />
              ))}
            </div>
          ) : regularListings.length > 0 ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {regularListings.map((item) => (
                <GlassCard key={item.id} className="overflow-hidden flex flex-col justify-between h-[340px] border-slate-100/50 group">
                  <div>
                    {/* Item Image with gradient overlay */}
                    <div className="h-40 w-full relative bg-slate-100 dark:bg-slate-950 overflow-hidden">
                      <img
                        loading="lazy" src={item.images?.split(';')[0] || undefined}
                        alt={item.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[8px] font-extrabold uppercase tracking-wider shadow-sm backdrop-blur-sm ${getTypeBadgeColor(item.type)}`}>
                        {item.type}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="p-4 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[140px]">
                          {item.title}
                        </h4>
                        <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/20 px-2 py-0.5 rounded border border-indigo-100/10">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-550 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {/* Owner Info & Details Action */}
                  <div className="px-4 pb-4 flex items-center justify-between border-t border-slate-50 dark:border-slate-850 pt-3">
                    <div className="flex items-center gap-2">
                      <img
                        src={item.owner.profile_photo}
                        alt={item.owner.name}
                        className="h-6 w-6 rounded-full bg-slate-100 object-cover"
                      />
                      <span className="text-[10px] font-bold text-slate-650 dark:text-slate-400">
                        {item.owner.name}
                      </span>
                    </div>
                    <Link
                      to={`/listing/${item.id}`}
                      className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-extrabold px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-850 transition-all shadow-sm"
                    >
                      View Details
                    </Link>
                  </div>
                </GlassCard>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 border border-dashed border-slate-200 rounded-3xl dark:border-slate-800 bg-white/30">
              <span className="text-3xl">📭</span>
              <h3 className="font-bold text-sm mt-3">No matching listings found</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                Try a wider radius or a different category.
              </p>
            </div>
          )}
        </div>

        {/* Right side recommended match panels */}
        <div className="flex flex-col gap-6">
          
          {/* Weather Widget */}
          <div className="flex flex-col gap-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-450">Local Weather</span>
            <WeatherWidget lat={user?.location_lat ?? null} lon={user?.location_lon ?? null} locationName={user?.location_name} />
          </div>

          {/* Recommended Communities */}
          <div className="flex flex-col gap-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-450">Recommended Communities</span>
            <div className="flex flex-col gap-3">
              {recCommunities.length > 0 ? (
                recCommunities.map((c) => (
                  <GlassCard key={c.id} className="p-4 flex items-center justify-between gap-3 border-slate-100/50" hoverEffect={true}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 bg-indigo-50 dark:bg-indigo-950/40 rounded-xl flex items-center justify-center text-indigo-500 font-bold shrink-0">
                        👥
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-slate-850 dark:text-white truncate">
                          {c.name}
                        </span>
                        <span className="text-[9px] text-slate-400 mt-0.5">
                          {c.category} • Local Group
                        </span>
                      </div>
                    </div>
                    <Link
                      to={`/communities/${c.id}`}
                      className="rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-650 text-[10px] font-extrabold px-3 py-1.5 dark:bg-indigo-950/40 dark:text-indigo-400 transition-all shrink-0"
                    >
                      Join
                    </Link>
                  </GlassCard>
                ))
              ) : (
                <div className="text-center py-6 border border-slate-100 rounded-2xl dark:border-slate-850 text-xs text-slate-400">
                  No group suggestions.
                </div>
              )}
            </div>
          </div>

          {/* Recommended Events */}
          <div className="flex flex-col gap-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-450">Upcoming Local Events</span>
            <div className="flex flex-col gap-3">
              {recEvents.length > 0 ? (
                recEvents.map((evt) => (
                  <GlassCard key={evt.id} className="p-4 flex items-center justify-between gap-3 border-slate-100/50" hoverEffect={true}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-10 w-10 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-xl flex items-center justify-center text-emerald-500 font-bold shrink-0">
                        📅
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-slate-850 dark:text-white truncate">
                          {evt.title}
                        </span>
                        <span className="text-[9px] text-slate-400 mt-0.5">
                          {evt.location_name}
                        </span>
                      </div>
                    </div>
                    <Link
                      to={`/events`}
                      className="rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[9px] font-extrabold px-3 py-1.5 dark:bg-slate-850 dark:text-slate-300 dark:hover:bg-slate-800 transition-all shrink-0"
                    >
                      RSVP
                    </Link>
                  </GlassCard>
                ))
              ) : (
                <div className="text-center py-6 border border-slate-100 rounded-2xl dark:border-slate-850 text-xs text-slate-400">
                  No local meetups scheduled.
                </div>
              )}
            </div>
          </div>

          {/* Recommended Items */}
          <div className="flex flex-col gap-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-455">Recommended Items</span>
            <div className="flex flex-col gap-3">
              {recListings.length > 0 ? (
                recListings.slice(0, 3).map((item) => (
                  <GlassCard key={item.id} className="p-3.5 flex gap-3 border-slate-100/50" hoverEffect={true}>
                    <img
                      loading="lazy" src={item.images?.split(';')[0] || undefined}
                      alt={item.title}
                      className="h-12 w-12 rounded-xl object-cover bg-slate-50 shrink-0"
                    />
                    <div className="flex flex-col gap-0.5 min-w-0 justify-center">
                      <span className="text-xs font-bold text-slate-850 dark:text-white truncate">
                        {item.title}
                      </span>
                      <span className="text-[9px] text-indigo-500 font-extrabold uppercase tracking-wide">
                        {item.type} • {item.category}
                      </span>
                      <Link
                        to={`/listing/${item.id}`}
                        className="text-[9px] font-bold text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 underline mt-1"
                      >
                        Inspect Resource
                      </Link>
                    </div>
                  </GlassCard>
                ))
              ) : (
                <div className="text-center py-6 border border-slate-100 rounded-2xl dark:border-slate-850 text-xs text-slate-405">
                  No matching recommendations.
                </div>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
