'use client';

import { FormEvent, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useRouter } from 'next/navigation';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [waitTime, setWaitTime] = useState(0);
  const router = useRouter();

  const handleSignup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (waitTime > 0) return; // Empêche de recliquer si temps d'attente

    setLoading(true);
    setError('');

    const { data, error } = await supabase.auth.signUp({
      email,
      password
    });

    if (error) {
      console.error('Erreur signup:', error.message);
      setError(error.message);

      // Si c'est une limitation de rate / délai
      if (error.message.includes('seconds') || error.message.includes('rate limit')) {
        // On met un timer pour désactiver le bouton
        let seconds = 60; // tu peux ajuster selon le message exact
        setWaitTime(seconds);

        const interval = setInterval(() => {
          seconds -= 1;
          setWaitTime(seconds);
          if (seconds <= 0) clearInterval(interval);
        }, 1000);
      }

      setLoading(false);
      return;
    }

    console.log('Utilisateur créé:', data.user);
    setLoading(false);
    
    if (data.user) {
      setSuccess(true);
      // Rediriger après un court délai pour montrer le message de succès
      setTimeout(() => {
        router.push('/');
      }, 2000);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
        <div className="bg-white p-8 rounded-lg shadow-md w-80 text-center">
          <h1 className="text-2xl font-bold mb-4 text-green-600">Inscription réussie !</h1>
          <p className="text-gray-600 mb-4">
            Vérifiez votre email pour confirmer votre compte.
          </p>
          <p className="text-sm text-gray-500">
            Redirection vers l&apos;accueil...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
      <div className="bg-white p-8 rounded-lg shadow-md w-80">
        <h1 className="text-2xl font-bold mb-6 text-center">Inscription</h1>
        
        <form onSubmit={handleSignup} className="flex flex-col gap-4">
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="border border-gray-300 p-3 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Mot de passe"
            required
            minLength={6}
            className="border border-gray-300 p-3 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          
          {error && (
            <div className="text-red-500 text-sm text-center">
              {error}
            </div>
          )}
          
          <button
            type="submit"
            disabled={loading || waitTime > 0}
            className={`p-3 rounded text-white font-medium ${
              loading || waitTime > 0 ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {waitTime > 0 ? `Patientez ${waitTime}s` : loading ? 'Inscription...' : "S'inscrire"}
          </button>
        </form>

        <div className="mt-4 text-center">
          <p className="text-sm text-gray-600">
            Déjà un compte ?{' '}
            <a href="/login" className="text-blue-600 hover:underline">
              Se connecter
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
