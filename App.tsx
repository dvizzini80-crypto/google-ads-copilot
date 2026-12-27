import React, { useState, useEffect } from 'react';
import PortfolioForm from './components/PortfolioForm';
import ResultsDashboard from './components/ResultsDashboard';
import { runBacktest } from './services/backtestService';
import type { Portfolio, BacktestResults, SavedPortfolio } from './types';
import Logo from './components/Logo';
import SavedPortfoliosList from './components/SavedPortfoliosList';

const App: React.FC = () => {
  const [results, setResults] = useState<BacktestResults | null>(null);
  const [currentPortfolio, setCurrentPortfolio] = useState<Portfolio | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [savedPortfolios, setSavedPortfolios] = useState<SavedPortfolio[]>([]);
  const [comparisonIds, setComparisonIds] = useState<string[]>([]);

  // Carica i portafogli salvati da localStorage al montaggio
  useEffect(() => {
    try {
      const storedPortfolios = localStorage.getItem('savedPortfolios');
      if (storedPortfolios) {
        setSavedPortfolios(JSON.parse(storedPortfolios));
      }
    } catch (e) {
      console.error("Impossibile caricare i portafogli da localStorage", e);
    }
  }, []);

  // Salva i portafogli su localStorage quando cambiano
  useEffect(() => {
    try {
      localStorage.setItem('savedPortfolios', JSON.stringify(savedPortfolios));
    } catch (e) {
      console.error("Impossibile salvare i portafogli su localStorage", e);
    }
  }, [savedPortfolios]);

  const handleBacktest = async (portfolio: Portfolio) => {
    setIsLoading(true);
    setError(null);
    setResults(null);
    setCurrentPortfolio(portfolio);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      const backtestResults = await runBacktest(portfolio);
      setResults(backtestResults);
    } catch (e) {
      if (e instanceof Error) {
        setError(e.message);
      } else {
        setError('Si è verificato un errore sconosciuto.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSavePortfolio = (name: string) => {
    if (!name.trim()) {
      alert("Inserisci un nome per il portafoglio.");
      return;
    }
    if (results && currentPortfolio) {
      const newSavedPortfolio: SavedPortfolio = {
        id: `portfolio-${Date.now()}`,
        name,
        portfolio: currentPortfolio,
        results,
        savedAt: new Date().toISOString()
      };
      setSavedPortfolios(prev => [...prev, newSavedPortfolio]);
    }
  };

  const handleDeletePortfolio = (id: string) => {
    setSavedPortfolios(prev => prev.filter(p => p.id !== id));
    setComparisonIds(prev => prev.filter(cid => cid !== id));
  };

  const handleToggleComparison = (id: string) => {
    setComparisonIds(prev => 
      prev.includes(id) ? prev.filter(cid => cid !== id) : [...prev, id]
    );
  };

  const comparisonPortfolios = savedPortfolios.filter(p => comparisonIds.includes(p.id));

  return (
    <div className="min-h-screen bg-brand-primary font-sans">
      <header className="bg-brand-secondary/50 backdrop-blur-sm p-4 shadow-lg border-b border-brand-accent sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between">
            <Logo />
            <div className="text-center">
              <h1 className="text-2xl font-bold text-brand-text">Backtester di Portafoglio</h1>
              <p className="text-sm text-brand-light hidden sm:block">Analisi Storica per Strategie di Investimento</p>
            </div>
            <div className="h-12 w-12 flex-shrink-0"></div> {/* Spacer to center title */}
        </div>
      </header>
      
      <main className="container mx-auto p-4 md:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1">
            <PortfolioForm onSubmit={handleBacktest} isLoading={isLoading} />
          </div>
          <div className="lg:col-span-2">
            {isLoading && (
              <div className="flex justify-center items-center h-full bg-brand-secondary rounded-xl p-8">
                <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-brand-highlight"></div>
              </div>
            )}
            {error && (
              <div className="bg-brand-danger/20 border border-brand-danger text-brand-danger px-4 py-3 rounded-xl" role="alert">
                <strong className="font-bold">Errore: </strong>
                <span className="block sm:inline">{error}</span>
              </div>
            )}
            {results && !isLoading && (
              <ResultsDashboard 
                results={results}
                onSave={handleSavePortfolio}
                comparisonPortfolios={comparisonPortfolios}
              />
            )}
            {!results && !isLoading && !error && (
                 <div className="flex flex-col justify-center items-center h-full bg-brand-secondary rounded-xl p-8 text-center border-2 border-dashed border-brand-accent">
                    <h2 className="text-2xl font-semibold text-brand-text mb-2">Benvenuto!</h2>
                    <p className="text-brand-light max-w-md">
                        Configura il tuo portafoglio nel pannello a sinistra ed esegui il backtest per visualizzare qui l'analisi della performance storica.
                    </p>
                    <div className="mt-6 p-4 bg-brand-primary rounded-lg border border-brand-accent text-sm text-yellow-400/80">
                      <p><span className="font-bold">Disclaimer:</span> Questo strumento utilizza dati storici simulati per una lista curata di ticker. I risultati sono a solo scopo illustrativo e non costituiscono una consulenza finanziaria.</p>
                    </div>
                </div>
            )}
          </div>
        </div>

        {savedPortfolios.length > 0 && (
          <div className="mt-8">
            <SavedPortfoliosList 
              portfolios={savedPortfolios}
              comparisonIds={comparisonIds}
              onToggleCompare={handleToggleComparison}
              onDelete={handleDeletePortfolio}
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;