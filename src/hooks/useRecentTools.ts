import { useCallback, useState } from 'react';
import {
  getFavoriteTools,
  getRecentTools,
  pushRecentTool,
  toggleFavoriteTool,
} from '@/lib/storage';

export function useRecentTools() {
  const [recent, setRecent] = useState<string[]>(() => getRecentTools());
  const [favorites, setFavorites] = useState<string[]>(() => getFavoriteTools());

  const recordRecent = useCallback((slug: string) => {
    setRecent(pushRecentTool(slug, 8));
  }, []);

  const toggleFavorite = useCallback((slug: string) => {
    setFavorites(toggleFavoriteTool(slug));
  }, []);

  const isFavorite = useCallback((slug: string) => favorites.includes(slug), [favorites]);

  return { recent, favorites, recordRecent, toggleFavorite, isFavorite };
}
