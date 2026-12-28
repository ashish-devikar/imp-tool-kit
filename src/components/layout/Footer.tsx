import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { ALL_TOOLS, CATEGORIES } from '@/data/tools';

export function Footer() {
  return (
    <footer className="border-t mt-14 px-4 sm:px-8 py-10 text-xs" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
      <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-8">
        <div className="col-span-2">
          <p className="font-bold text-sm">ImpToolKit</p>
          <p className="mt-2 leading-relaxed max-w-xs" style={{ color: 'var(--text-muted)' }}>
            {ALL_TOOLS.length} free browser-native utilities for images, video, GIFs, PDFs, documents, and code. Built for speed, offline PWA support, and strict privacy.
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 text-emerald-500 font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero APIs · Zero Cloud Uploads
          </div>
        </div>

        {CATEGORIES.slice(0, 4).map((cat) => (
          <div key={cat.id}>
            <p className="font-semibold mb-2.5">{cat.shortName}</p>
            <ul className="space-y-1.5" style={{ color: 'var(--text-muted)' }}>
              <li>
                <Link to={`/category/${cat.id}`} className="hover:text-indigo-400">
                  All {cat.shortName} Tools
                </Link>
              </li>
              {ALL_TOOLS.filter((t) => t.category === cat.id)
                .slice(0, 4)
                .map((t) => (
                  <li key={t.slug}>
                    <Link to={`/tools/${t.slug}`} className="hover:text-indigo-400">
                      {t.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>

      <div
        className="max-w-6xl mx-auto mt-8 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-2"
        style={{ borderColor: 'var(--border)', color: 'var(--text-soft)' }}
      >
        <p>© {new Date().getFullYear()} ImpToolKit — Open-Source Local Browser Studio</p>
        <div className="flex items-center gap-4">
          <Link to="/batch" className="hover:text-indigo-400">Batch Studio</Link>
          <Link to="/privacy" className="hover:text-indigo-400">Privacy &amp; Limitations</Link>
        </div>
      </div>
    </footer>
  );
}
