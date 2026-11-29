import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Clock, Footprints, MapPin } from 'lucide-react';
import { data } from '@/lib/data';
import { searchFor } from '@/lib/googleMaps';
import { cityArt } from '@/components/BraboHero';

export async function generateStaticParams() {
  const slugs = await data.getGuideSlugs();
  // output: 'export' refuses an empty list. While every guide is still a draft, build one 404 page instead.
  return (slugs.length ? slugs : ['_none']).map((slug) => ({ slug }));
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = await data.getGuide(slug);
  if (!guide) notFound();

  const chips = [
    guide.walk.distance && { Icon: Footprints, text: guide.walk.distance },
    guide.walk.duration && { Icon: Clock, text: guide.walk.duration },
    { Icon: MapPin, text: `${guide.stops.length} stops` },
  ].filter((c): c is { Icon: typeof MapPin; text: string } => Boolean(c));

  const Art = cityArt[slug];
  const heroText = (
    <>
      <p className="uppercase tracking-widest text-sm mb-2">City guide{guide.country ? ` · ${guide.country.name}` : ''}</p>
      <h1 className="text-4xl md:text-6xl font-heading font-bold mb-4">{guide.title}</h1>
      {guide.description && (
        <p className="text-lg md:text-xl max-w-2xl" style={{ fontFamily: 'Lato, sans-serif' }}>
          {guide.description}
        </p>
      )}
      {guide.mapsList && (
        <a
          href={guide.mapsList}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 mt-6 px-4 py-2.5 rounded-xl text-white font-heading font-bold hover:opacity-90 transition-opacity"
          style={{ backgroundColor: '#2A9D8F' }}
        >
          <MapPin size={16} />
          All our pins on Google Maps
        </a>
      )}
    </>
  );

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F4F1ED' }}>
      {Art ? (
        <section className="-mt-16 pt-24 pb-8" style={{ backgroundColor: '#EAF4F3', color: '#4C3A7A' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-2 gap-8 items-center">
            <div>{heroText}</div>
            <Art className="w-full max-w-xl mx-auto" />
          </div>
        </section>
      ) : (
        <section className="relative h-[60vh] min-h-[420px] flex items-end text-white -mt-16" style={{ backgroundColor: '#4C3A7A' }}>
          {guide.coverImage && (
            <Image src={guide.coverImage.url} alt={guide.coverImage.alt || guide.title} fill className="object-cover" priority unoptimized />
      )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12">
{heroText}
        </div>
      </section>
      )}

      {/* Columns, not a grid: sections differ a lot in length, and columns pack them without gaps. */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 columns-1 md:columns-2 lg:columns-3 gap-8">
        {guide.recommendations.map((section) => (
          <div key={section.title} className="break-inside-avoid mb-8 bg-white rounded-2xl p-6 shadow-sm">
            <h2 className="text-2xl font-heading font-bold mb-2" style={{ color: '#4C3A7A' }}>
              {section.title}
            </h2>
            {section.intro && <p className="text-gray-600 mb-4" style={{ fontFamily: 'Lato, sans-serif' }}>{section.intro}</p>}
            <ul className="space-y-3 mt-4" style={{ fontFamily: 'Lato, sans-serif' }}>
              {section.items.map((item) => (
                <li key={item.name}>
                  {item.maps === false ? (
                    <span className="font-semibold text-gray-900">{item.name}</span>
                  ) : (
                    <a
                      href={searchFor(typeof item.maps === 'string' ? item.maps : `${item.name}, ${guide.title}`)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-gray-900 underline decoration-[#2A9D8F]/40 underline-offset-4 hover:text-[#F57D50] transition-colors"
                    >
                      {item.name}
                    </a>
                  )}
                  {item.description && <p className="text-sm text-gray-600 mt-0.5">{item.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <Link
          href={`/guides/${slug}/walk`}
          className="group block rounded-2xl p-8 md:p-10 bg-white text-gray-900 border-2 border-gray-900 shadow-[8px_8px_0_#F57D50] hover:shadow-[4px_4px_0_#F57D50] hover:translate-x-1 hover:translate-y-1 transition-all"
        >
          <p className="inline-block uppercase tracking-widest text-xs font-bold mb-4 px-3 py-1 rounded-full text-white -rotate-2" style={{ backgroundColor: '#2A9D8F' }}>
            Suggested walk
          </p>
          <h2 className="text-3xl md:text-5xl font-heading font-black mb-3 tracking-tight">Walking {guide.title}</h2>
          {guide.walk.description && (
            <p className="text-lg max-w-2xl mb-6 text-gray-600" style={{ fontFamily: 'Lato, sans-serif' }}>
              {guide.walk.description}
            </p>
          )}
          <ul className="flex flex-wrap gap-3 mb-8">
            {chips.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-2 border-2 border-gray-900 px-3 py-1.5 rounded-full text-sm font-semibold" style={{ backgroundColor: '#EAF4F3' }}>
                <Icon size={16} />
                {text}
              </li>
            ))}
          </ul>
          <span className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-gray-900 text-white font-heading font-bold group-hover:bg-[#F57D50] transition-colors">
            See the walk, stop by stop
            <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </span>
        </Link>
      </section>
    </div>
  );
}
