import { WifiOff, TriangleAlert } from 'lucide-react';
import Button from './Button';

export default function ErrorState({ error, onRetry }) {
  const offline = error?.status === 503 || error?.code === 'DEVICE_UNAVAILABLE';
  const Icon = offline ? WifiOff : TriangleAlert;
  return (
    <div className="flex flex-col items-center px-6 py-20 text-center">
      <Icon size={38} strokeWidth={1.5} className={`mb-3 ${offline ? 'text-muted' : 'text-warn'}`} />
      <p className="font-display text-[28px] leading-tight tracking-[-0.5px]">{offline ? 'Drive is offline' : 'Something went wrong'}</p>
      <p className="mt-1 max-w-md text-[13px] text-muted">
        {offline ? 'The ESP32 is not answering. Check that it is powered, on Wi-Fi, and that the SD card is seated.' : null}
        {offline && <br />}
        <span className="font-mono text-[12px]">{error?.message}</span>
      </p>
      {onRetry && <Button className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}
