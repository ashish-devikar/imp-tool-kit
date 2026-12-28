import { useEffect } from 'react';
import type { ToolFaq } from '@/types/tool';

export interface SeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  faqs?: ToolFaq[];
  toolName?: string;
}

export function useSeo({ title, description, canonicalPath, faqs, toolName }: SeoConfig) {
  useEffect(() => {
    document.title = title;

    const setMeta = (selector: string, attr: string, value: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        if (selector.includes('property=')) {
          const prop = selector.match(/property="([^"]+)"/)?.[1];
          if (prop) el.setAttribute('property', prop);
        } else {
          const name = selector.match(/name="([^"]+)"/)?.[1];
          if (name) el.setAttribute('name', name);
        }
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };

    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);

    if (canonicalPath) {
      const url = `${window.location.origin}${canonicalPath}`;
      let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = url;
    }

    // Dynamic JSON-LD structured data
    const scriptId = 'imptoolkit-jsonld';
    document.getElementById(scriptId)?.remove();
    if (toolName) {
      const ld: Record<string, unknown>[] = [
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: toolName,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Any (Web Browser)',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          description,
        },
      ];
      if (faqs && faqs.length > 0) {
        ld.push({
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        });
      }
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(ld);
      document.head.appendChild(script);
    }

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [title, description, canonicalPath, faqs, toolName]);
}
