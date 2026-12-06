import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock, Footprints, MapPin, Navigation } from 'lucide-react';
import { data } from '@/lib/data';
import { walkLinks } from '@/lib/googleMaps';
import CityGuideMap from '@/components/CityGuideMap';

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

  return (
    <div className="plain-headings min-h-screen text-gray-900" style={{ backgroundColor: '#F4F1ED', fontFamily: 'Lato, sans-serif' }}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 space-y-8">
        <header>
          <Link href={`/guides/${slug}`} className="inline-flex items-center gap-2 uppercase tracking-widest text-sm text-gray-600 mb-2 hover:underline">
            <ArrowLeft size={16} />
            {guide.title} city guide
          </Link>
          <h1 className="text-4xl md:text-5xl font-heading font-bold mb-4">Walking {guide.title}</h1>
          {guide.walk.description && <p className="text-lg text-gray-700 max-w-2xl mb-4">{guide.walk.description}</p>}
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600">
            {chips.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-2">
                <Icon size={16} />
                {text}
              </li>
            ))}
          </ul>
        </header>

        {map && <CityGuideMap guide={guide} map={map} />}

        <table className="w-full bg-white rounded-2xl shadow-sm overflow-hidden text-left">
          <thead className="text-xs uppercase tracking-wider text-gray-500 border-b border-gray-200">
            <tr>
              <th className="py-3 pl-5 pr-2 w-12">#</th>
              <th className="py-3 px-3">Stop</th>
              <th className="py-3 pl-3 pr-5 hidden sm:table-cell">About</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 align-top">
            {guide.stops.map((stop, i) => (
              <tr key={i}>
                <td className="py-3 pl-5 pr-2 font-bold text-[#F57D50]">{i + 1}</td>
                <td className="py-3 px-3 font-semibold">
                  {stop.name}
                  {/* Phones drop the third column; the description goes under the name instead. */}
                  {stop.description && <p className="sm:hidden font-normal text-sm text-gray-600 mt-1">{stop.description}</p>}
                </td>
                <td className="py-3 pl-3 pr-5 text-gray-600 hidden sm:table-cell">{stop.description}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {walk.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {walk.map((part) => (
              <a
                key={part.url}
                href={part.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white font-heading font-bold hover:opacity-90 transition-opacity"
                style={{ backgroundColor: '#2A9D8F' }}
              >
                <Navigation size={16} />
                {walk.length === 1 ? 'Open the whole walk in Google Maps' : `Google Maps: stops ${part.from}–${part.to}`}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
