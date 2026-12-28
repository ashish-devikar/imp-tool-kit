import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Dropzone } from '@/components/ui/Dropzone';
import { DynamicIcon } from '@/components/ui/DynamicIcon';
import { getCategoryById, suggestToolsForFile } from '@/data/tools';
import { inspectFile } from '@/lib/fileInspect';
import { formatBytes } from '@/lib/format';

export function UniversalConverterWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [sigLabel, setSigLabel] = useState('');

  const handleFile = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const info = await inspectFile(f);
    setSigLabel(`${info.detected.label} (${info.detected.mime})`);
  };

  const suggestions = file ? suggestToolsForFile(file) : [];

  return (
    <div className="space-y-5">
      <Dropzone onFiles={handleFile} title="Drop any supported file to see genuine local conversion options" />

      {file && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <h3 className="font-semibold text-base">{file.name}</h3>
              <p className="font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {formatBytes(file.size)} · Detected: {sigLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {suggestions.map((tool) => {
              const cat = getCategoryById(tool.category);
              return (
                <Link
                  key={tool.slug}
                  to={`/tools/${tool.slug}`}
                  className="flex items-center gap-3 rounded-xl border p-3.5 transition-all hover:border-indigo-500/50 hover:bg-indigo-500/[0.05]"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: cat?.badgeBg, color: cat?.accentFrom }}>
                    <DynamicIcon name={tool.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{tool.name}</p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>{tool.outputFormats || tool.engine}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 opacity-60" />
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
