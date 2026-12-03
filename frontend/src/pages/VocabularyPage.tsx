import React, { useEffect, useState } from 'react';
import {
  Volume2,
  Star,
  Plus,
  Search,
  RotateCw,
  Shuffle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api/client';
import { useDataCacheStore } from '../store/dataCacheStore';

interface VocabCard {
  id: string;
  word: string;
  ipa: string;
  audioUrl?: string | null;
  viMeaning: string;
  enDefinition: string;
  exampleEn: string;
  exampleVi: string;
  wordType: string;
  synonyms: string[];
  antonyms: string[];
  topic: string;
  difficulty: string;
  progress?: {
    status: string;
    isFavorite: boolean;
    intervalDays: number;
  } | null;
}

export const VocabularyPage: React.FC = () => {
  const { getEntry, setEntry, isFresh, invalidate } = useDataCacheStore();
  const cachedDue = getEntry<any>('vocabDue');
  const cachedCols = getEntry<any[]>('vocabCollections');

  const [mode, setMode] = useState<'DUE' | 'ALL'>('DUE');
  const [cards, setCards] = useState<VocabCard[]>(cachedDue?.dueCards || []);
  const [collections, setCollections] = useState<any[]>(cachedCols || []);
  const [selectedCollection, setSelectedCollection] = useState<string>('');
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [stats, setStats] = useState(
    cachedDue?.stats || {
      wordsLearned: 0,
      wordsDue: 0,
      reviewAccuracy: 0,
      retention: 0,
    }
  );
  const [newCollectionName, setNewCollectionName] = useState('');
  const [loading, setLoading] = useState(!cachedDue);

  const loadDue = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/flashcards/due');
      setCards(res.data.data.dueCards);
      setStats(res.data.data.stats);
      setEntry('vocabDue', res.data.data);
      if (!silent) {
        setCurrentIdx(0);
        setFlipped(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await api.get('/vocabulary', {
        params: {
          collectionId: selectedCollection || undefined,
          search: search || undefined,
          favorites: favoritesOnly ? 'true' : undefined,
        },
      });
      setCards(res.data.data);
      setCurrentIdx(0);
      setFlipped(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isFresh('vocabCollections', 120_000)) {
      api.get('/flashcards/collections').then((res) => {
        setCollections(res.data.data);
        setEntry('vocabCollections', res.data.data);
      });
    }
    if (!isFresh('vocabDue', 60_000)) {
      loadDue(Boolean(cachedDue));
    }
  }, []);

  useEffect(() => {
    if (mode === 'ALL') {
      loadAll();
    }
  }, [mode, selectedCollection, favoritesOnly]);

  const speakWord = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    }
  };

  const handleReview = async (rating: 'AGAIN' | 'HARD' | 'GOOD' | 'EASY') => {
    const card = cards[currentIdx];
    if (!card) return;
    await api.post('/flashcards/review', { vocabularyId: card.id, rating });
    invalidate(['dashboard', 'history', 'vocabDue']);
    setFlipped(false);
    if (currentIdx < cards.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else {
      loadDue();
    }
  };

  const handleStatusUpdate = async (status: 'KNOWN' | 'LEARNING' | 'DIFFICULT') => {
    const card = cards[currentIdx];
    if (!card) return;
    const res = await api.post('/flashcards/review', { vocabularyId: card.id, status });
    const updated = [...cards];
    updated[currentIdx] = { ...card, progress: res.data.data };
    setCards(updated);
  };

  const handleToggleFavorite = async () => {
    const card = cards[currentIdx];
    if (!card) return;
    const nextFav = !card.progress?.isFavorite;
    const res = await api.post('/flashcards/review', {
      vocabularyId: card.id,
      isFavorite: nextFav,
    });
    const updated = [...cards];
    updated[currentIdx] = { ...card, progress: res.data.data };
    setCards(updated);
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionName.trim()) return;
    const res = await api.post('/flashcards/collections', {
      name: newCollectionName.trim(),
      topic: 'Custom',
    });
    setCollections((prev) => [...prev, res.data.data]);
    setNewCollectionName('');
  };

  const handleShuffle = () => {
    setCards((prev) => [...prev].sort(() => Math.random() - 0.5));
    setCurrentIdx(0);
    setFlipped(false);
  };

  const card = cards[currentIdx];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Vocabulary Flashcards</h1>
          <p className="text-sm text-slate-500">
            Master high-frequency TOEIC vocabulary with SM-2 spaced repetition and topic collections.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setMode('DUE');
              loadDue();
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              mode === 'DUE' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Study Due ({stats.wordsDue})
          </button>
          <button
            onClick={() => setMode('ALL')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              mode === 'ALL' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Browse Collections
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Words Learned</span>
          <p className="text-xl font-bold text-slate-900">{stats.wordsLearned}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Due for Review</span>
          <p className="text-xl font-bold text-blue-600">{stats.wordsDue}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Review Accuracy</span>
          <p className="text-xl font-bold text-emerald-600">{stats.reviewAccuracy}%</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="text-xs text-slate-500">Retention Rate</span>
          <p className="text-xl font-bold text-slate-900">{stats.retention}%</p>
        </div>
      </div>

      {/* Browse Filter Bar */}
      {mode === 'ALL' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAll()}
              placeholder="Search English or Vietnamese..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={selectedCollection}
            onChange={(e) => setSelectedCollection(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All 12 Topic Collections</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c._count?.words ?? 0})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setFavoritesOnly(!favoritesOnly)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium ${
              favoritesOnly ? 'border-amber-400 bg-amber-50 text-amber-800' : 'border-slate-300 text-slate-700'
            }`}
          >
            <Star className="h-4 w-4" />
            Favorites
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Shuffle className="h-4 w-4" />
            Random
          </button>
        </div>
      )}

      {/* Flashcard Stage */}
      {loading ? (
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      ) : !card ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
          <p className="text-base font-semibold text-slate-800">All caught up!</p>
          <p className="text-sm text-slate-500 mt-1">
            No flashcards match your current filter or due queue.
          </p>
        </div>
      ) : (
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Card {currentIdx + 1} of {cards.length} · Topic: <strong>{card.topic}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleFavorite}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 border ${
                  card.progress?.isFavorite
                    ? 'border-amber-400 bg-amber-50 text-amber-700'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <Star className="h-3.5 w-3.5" />
                {card.progress?.isFavorite ? 'Favorited' : 'Favorite'}
              </button>
            </div>
          </div>

          <div className="relative rounded-3xl border border-slate-200 bg-white shadow-sm transition-colors hover:border-blue-300">
            {!flipped && (
              <button
                type="button"
                onClick={() => speakWord(card.word)}
                aria-label={`Pronounce ${card.word}`}
                className="absolute right-5 top-5 z-10 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <Volume2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
                Pronounce
              </button>
            )}
            <button
              type="button"
              onClick={() => setFlipped(!flipped)}
              aria-label={flipped ? 'Show word front' : 'Reveal meaning'}
              className="w-full p-8 min-h-[280px] flex flex-col justify-between text-left rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {!flipped ? (
                <div className="flex flex-col items-center justify-center flex-1 text-center space-y-3 w-full">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {card.wordType} · {card.difficulty}
                  </span>
                  <h2 className="text-4xl font-extrabold text-slate-900 tracking-tight">
                    {card.word}
                  </h2>
                  <p className="text-base font-mono-tabular text-slate-500">{card.ipa}</p>
                  <p className="text-xs text-slate-400 pt-4 inline-flex items-center gap-1.5">
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Click card to reveal meaning
                  </p>
                </div>
              ) : (
                <div className="space-y-4 w-full">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900">{card.word}</h3>
                      <p className="text-xs font-mono-tabular text-slate-500">
                        {card.ipa} · {card.wordType}
                      </p>
                    </div>
                    <span className="text-lg font-bold text-blue-700">{card.viMeaning}</span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">
                    <strong>Definition:</strong> {card.enDefinition}
                  </p>

                  <div className="rounded-xl bg-slate-50 p-3.5 text-sm space-y-1">
                    <p className="text-slate-900">&ldquo;{card.exampleEn}&rdquo;</p>
                    <p className="text-xs text-slate-500">{card.exampleVi}</p>
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                    {card.synonyms?.length > 0 && (
                      <span>
                        <strong>Synonyms:</strong> {card.synonyms.join(', ')}
                      </span>
                    )}
                    {card.antonyms?.length > 0 && (
                      <span>
                        <strong>Antonyms:</strong> {card.antonyms.join(', ')}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </button>
          </div>

          {/* SM-2 Rating Controls */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleReview('AGAIN')}
              className="min-h-[44px] rounded-xl border border-red-200 bg-red-50 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              Again (1d)
            </button>
            <button
              type="button"
              onClick={() => handleReview('HARD')}
              className="min-h-[44px] rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-xs font-bold text-amber-700 hover:bg-amber-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              Hard
            </button>
            <button
              type="button"
              onClick={() => handleReview('GOOD')}
              className="min-h-[44px] rounded-xl border border-blue-200 bg-blue-50 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Good
            </button>
            <button
              type="button"
              onClick={() => handleReview('EASY')}
              className="min-h-[44px] rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Easy
            </button>
          </div>

          {/* Quick Status */}
          <div className="flex justify-center gap-2">
            {(['KNOWN', 'LEARNING', 'DIFFICULT'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => handleStatusUpdate(st)}
                className={`rounded-lg px-3 py-1 text-xs font-medium border ${
                  card.progress?.status === st
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Mark {st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Custom Collection Creator */}
      <form
        onSubmit={handleCreateCollection}
        className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center gap-3"
      >
        <input
          type="text"
          value={newCollectionName}
          onChange={(e) => setNewCollectionName(e.target.value)}
          placeholder="Create a custom vocabulary collection..."
          className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Add Collection
        </button>
      </form>
    </div>
  );
};
