import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Bike, Laptop, Wrench, Shirt, Armchair, Search, Moon, Sun, ChevronDown, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Neighborhood, Mark } from './Neighborhood';
import './landing.css';

const categories = [
  ['Electronics', Laptop], ['Books', BookOpen], ['Sports', Bike],
  ['Services', Wrench], ['Fashion', Shirt], ['Furniture', Armchair]
] as const;

const questions = [
  ['How do I borrow something?', 'Search for an item, sign in and open a listing. Message the owner to agree on a pickup time, any costs and a return date.'],
  ['Can I offer help too?', 'Yes. Sign in and create a listing for something you can lend or a service you can offer.'],
  ['How can I meet someone safely?', 'Keep the conversation in HelpUp, meet in a busy public place and inspect the item together before leaving.'],
  ['What if I need urgent help?', 'Use the Emergency board after signing in to ask neighbors for help. For immediate danger, contact local emergency services first.']
];

export function Landing() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const start = user ? '/home' : '/login';
  return <div className="welcome" id="top">
    <header>
      <a href="/" className="wordmark"><Mark/>Nearby <span>HelpUp</span></a>
      <nav><a href="#categories">Categories</a><a href="#how">How it works</a><a href="#faq">FAQ</a></nav>
      <div className="actions">
        <button aria-label={theme === 'dark' ? 'Use light mode' : 'Use dark mode'} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun/> : <Moon/>}
        </button>
        {!user && <Link to="/login">Sign in</Link>}
        <Link className="primary" to={user ? start : '/login?join=1'}>{user ? 'Dashboard' : 'Get started'} <ArrowRight/></Link>
      </div>
    </header>
    <main>
      <section className="intro">
        <div>
          <small><MapPin/> Neighborhood sharing</small>
          <h1>What you need<br/>is <span>right nearby.</span></h1>
          <p>Borrow a bike, lend a book or find a helping hand. Connect with people in your neighborhood.</p>
          <form role="search" onSubmit={event => {
            event.preventDefault();
            navigate(query.trim() ? start + '?search=' + encodeURIComponent(query.trim()) : start);
          }}>
            <Search/><input type="search" aria-label="Search nearby" placeholder="What are you looking for?" value={query} onChange={event => setQuery(event.target.value)}/>
            <button className="primary" aria-label="Search nearby"><span>Search</span><ArrowRight/></button>
          </form>
          <div className="suggestions">Try
            {['Bicycle', 'Calculator', 'Drill'].map(term => <Link key={term} to={start + '?search=' + term}>{term}</Link>)}
          </div>
          <a href="/NearbyHelpUp.apk" download="NearbyHelpUp.apk" className="mt-5 min-h-11 w-fit text-sm font-semibold underline underline-offset-4">Download Android APK · Test build</a>
        </div>
        <Neighborhood/>
      </section>
      <section id="categories">
        <div className="sectionTitle"><h2>Browse by category</h2><Link to={start}>View all <ArrowRight/></Link></div>
        <div className="tiles">{categories.map(([name, Icon]) =>
          <Link key={name} to={start + '?category=' + name}><i><Icon/></i>{name}</Link>
        )}</div>
      </section>
      <section id="how">
        <h2>How it works</h2>
        <div>{[
          ['Find a match', 'Search nearby listings or post an offer of your own.'],
          ['Start a conversation', 'Chat about availability, cost and a place to meet.'],
          ['Meet and share', 'Check the item together and agree on when to bring it back.']
        ].map(([title, body], index) => <article key={title}><small>0{index + 1}</small><h3>{title}</h3><p>{body}</p></article>)}</div>
      </section>
      <section id="faq"><h2>Common questions</h2>
        {questions.map(([title, body]) => <details key={title}><summary>{title}<ChevronDown/></summary><p>{body}</p></details>)}
      </section>
    </main>
    <footer>Nearby HelpUp<a href="#top">Back to top ↑</a></footer>
  </div>;
}
