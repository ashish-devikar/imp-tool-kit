import { useState } from 'react';
import { ChevronDown, AlertTriangle, HelpCircle, BookOpen, Cpu } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { getRelatedTools } from '@/data/tools';
import { ToolCard } from './ToolCard';

export function SeoSections({ tool }: { tool: ToolDefinition }) {
  const related = getRelatedTools(tool);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="mt-10 space-y-8">
      {/* Disclosure for tools with known local browser limits */}
      {tool.limitations && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-500 mb-0.5">Browser Processing Notes &amp; Limitations</p>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {tool.limitations}
            </p>
          </div>
        </div>
      )}

      {/* How to use & Format Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="panel-card p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-semibold text-base mb-4">
            <BookOpen className="h-4 w-4 text-indigo-400" />
            How to use {tool.name}
          </h2>
          <ol className="space-y-2.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            {tool.howTo.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-400 text-xs font-bold">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="panel-card p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-semibold text-base">
            <Cpu className="h-4 w-4 text-cyan-400" />
            Technical Details
          </h2>
          <div className="space-y-2.5 text-xs">
            <div>
              <p className="uppercase tracking-wider font-semibold" style={{ color: 'var(--text-soft)' }}>Engine</p>
              <p className="mt-0.5 font-medium" style={{ color: 'var(--text)' }}>{tool.engine}</p>
            </div>
            {tool.acceptedFormats && (
              <div>
                <p className="uppercase tracking-wider font-semibold" style={{ color: 'var(--text-soft)' }}>Supported Inputs</p>
                <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>{tool.acceptedFormats}</p>
              </div>
            )}
            {tool.outputFormats && (
              <div>
                <p className="uppercase tracking-wider font-semibold" style={{ color: 'var(--text-soft)' }}>Outputs</p>
                <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>{tool.outputFormats}</p>
              </div>
            )}
            <div>
              <p className="uppercase tracking-wider font-semibold" style={{ color: 'var(--text-soft)' }}>Privacy Guarantee</p>
              <p className="mt-0.5 text-emerald-500 font-medium">100% local · Zero uploads · No API key</p>
            </div>
          </div>
        </section>
      </div>

      {/* FAQs */}
      {tool.faqs.length > 0 && (
        <section className="panel-card p-5">
          <h2 className="flex items-center gap-2 font-semibold text-base mb-4">
            <HelpCircle className="h-4 w-4 text-indigo-400" />
            Frequently Asked Questions
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {tool.faqs.map((faq, idx) => (
              <div key={idx} className="py-3 first:pt-0 last:pb-0">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between text-left text-sm font-medium cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {faq.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related Tools */}
      {related.length > 0 && (
        <section>
          <h2 className="font-semibold text-base mb-4">Related Tools</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {related.map((rt) => (
              <ToolCard key={rt.slug} tool={rt} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
