import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock, ExternalLink, Footprints, MapPin, Navigation } from 'lucide-react';
import { data } from '@/lib/data';
import { directionsTo, walkLinks } from '@/lib/googleMaps';
import { EXTRA_META, EXTRA_TYPES } from '@/lib/guideExtras';
import CityGuideMap from '@/components/CityGuideMap';
import RichText from '@/components/RichText';

export async function generateStaticParams() {
  const slugs = await data.getGuideSlugs();
  // output: 'export' refuses an empty list. While every guide is still a draft, build one 404 page instead.
  return (slugs.length ? slugs : ['_none']).map((slug) => ({ slug }));
}

export default async function GuideWalkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = await data.getGuide(slug);
  if (!guide) notFound();

  const map = await data.getCityMap(slug);
  const walk = walkLinks(guide.stops.map((s) => s.location));
  const chips = [
    guide.walk.distance && { Icon: Footprints, text: guide.walk.distance },
    guide.walk.duration && { Icon: Clock, text: guide.walk.duration },
    { Icon: MapPin, text: `${guide.stops.length} stops` },
  ].filter((c): c is { Icon: typeof MapPin; text: string } => Boolean(c));
  const nearby = EXTRA_TYPES.map((type) => ({ type, items: guide.extras.filter((e) => e.type === type) })).filter((g) => g.items.length);

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F4F1ED' }}>
      <section className="relative h-[60vh] min-h-[420px] flex items-end text-white -mt-16" style={{ backgroundColor: '#4C3A7A' }}>
        {guide.coverImage && (
          <Image src={guide.coverImage.url} alt={guide.coverImage.alt || guide.title} fill className="object-cover" priority unoptimized />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <Link href={`/guides/${slug}`} className="inline-flex items-center gap-2 uppercase tracking-widest text-sm mb-2 hover:underline">
            <ArrowLeft size={16} />
            {guide.title} city guide
          </Link>
          <h1 className="text-4xl md:text-6xl font-heading font-bold mb-4">Walking {guide.title}</h1>
          {guide.walk.description && (
            <p className="text-lg md:text-xl max-w-2xl mb-6" style={{ fontFamily: 'Lato, sans-serif' }}>
              {guide.walk.description}
            </p>
          )}
          <ul className="flex flex-wrap gap-3">
            {chips.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-2 bg-white/15 backdrop-blur px-3 py-1.5 rounded-full text-sm">
                <Icon size={16} />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* top-40 clears the fixed navigation and its curve; CityGuideMap caps its height so this column fits a 768 px screen. */}
        <div className="lg:sticky lg:top-40 self-start space-y-4">
          {map && (
            <div className="rounded-2xl overflow-hidden shadow-lg bg-white">
              <CityGuideMap guide={guide} map={map} />
            </div>
          )}
          <div>
            {walk.length > 1 && <p className="text-sm font-semibold text-gray-600 mb-2">Open the walk in Google Maps, in {walk.length} parts:</p>}
            <div className="flex flex-wrap gap-2">
              {walk.map((part, i) => (
                <a
                  key={part.url}
                  href={part.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={walk.length === 1 ? undefined : `Google Maps: part ${i + 1} (stops ${part.from}–${part.to})`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white font-heading font-bold hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: '#2A9D8F' }}
                >
                  <Navigation size={16} />
                  {walk.length === 1 ? 'Open walk in Google Maps' : `Stops ${part.from}–${part.to}`}
                </a>
              ))}
            </div>
          </div>
        </div>

        <ol className="space-y-6">
          {guide.stops.map((stop, i) => (
            <li key={i} id={`stop-${i + 1}`} className="scroll-mt-32 bg-white rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <span className="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full text-white font-bold" style={{ backgroundColor: '#F57D50' }}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0 space-y-3">
                  <h2 className="text-xl font-heading font-bold" style={{ color: '#4C3A7A' }}>
                    {stop.name}
                  </h2>
                  {stop.description && (
                    <p className="text-gray-700" style={{ fontFamily: 'Lato, sans-serif' }}>
                      {stop.description}
                    </p>
                  )}
                  {stop.tips && <RichText content={stop.tips} className="prose prose-sm max-w-none text-gray-700" style={{ fontFamily: 'Lato, sans-serif' }} />}
                  {stop.gallery.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {stop.gallery.map((m) => (
                        <div key={m.url} className="relative aspect-[4/3] rounded-lg overflow-hidden">
                          <Image src={m.url} alt={m.alt || stop.name} fill className="object-cover" unoptimized />
                        </div>
                      ))}
                    </div>
                  )}
                  <a
                    href={directionsTo(stop.location)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2A9D8F] hover:text-[#F57D50] transition-colors"
                  >
                    <ExternalLink size={14} />
                    Directions
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {nearby.length > 0 && (
        <section className="bg-white py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-3xl font-heading font-bold mb-8" style={{ color: '#4C3A7A' }}>
              Also nearby
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {nearby.map(({ type, items }) => {
                const { label, Icon } = EXTRA_META[type];
                return (
                  <div key={type}>
                    <h3 className="flex items-center gap-2 text-lg font-heading font-bold mb-4" style={{ color: '#2A9D8F' }}>
                      <Icon size={20} />
                      {label}
                    </h3>
                    <ul className="space-y-4">
                      {items.map((x) => (
                        <li key={x.name}>
                          <a href={directionsTo(x.location)} target="_blank" rel="noreferrer" className="font-semibold text-gray-900 hover:text-[#F57D50] transition-colors">
                            {x.name}
                          </a>
                          {x.description && <p className="text-sm text-gray-600 mt-1">{x.description}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
