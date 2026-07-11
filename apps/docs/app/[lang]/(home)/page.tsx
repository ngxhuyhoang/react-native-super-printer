import { DynamicLink } from 'fumadocs-core/dynamic-link';

export default async function HomePage({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  const isVi = lang === 'vi';

  return (
    <div className="flex flex-col justify-center text-center flex-1">
      <h1 className="text-2xl font-bold mb-4">react-native-super-printer</h1>
      <p>
        {isVi
          ? 'In ra máy in nhiệt, POS, tem nhãn và máy in văn phòng từ React Native. '
          : 'Print to thermal, POS, label, and office printers from React Native. '}
        <DynamicLink href="/[lang]/docs" className="font-medium underline">
          {isVi ? 'Xem tài liệu' : 'Read the docs'}
        </DynamicLink>
        .
      </p>
    </div>
  );
}
