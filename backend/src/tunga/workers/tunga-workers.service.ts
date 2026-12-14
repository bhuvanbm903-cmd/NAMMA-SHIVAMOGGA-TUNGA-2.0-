import { Injectable } from '@nestjs/common';

export abstract class IVoiceTranscriber {
  abstract transcribeAudio(params: {
    audioBase64: string;
    hintLocale?: 'kn' | 'en' | 'hi';
  }): Promise<{ transcript: string; detectedLanguage: 'kn' | 'en' | 'hi' }>;
}

@Injectable()
export class MockVoiceTranscriber extends IVoiceTranscriber {
  async transcribeAudio(params: {
    hintLocale?: 'kn' | 'en' | 'hi';
  }): Promise<{ transcript: string; detectedLanguage: 'kn' | 'en' | 'hi' }> {
    const lang = params.hintLocale ?? 'kn';
    return {
      transcript:
        lang === 'kn'
          ? 'ವಿದ್ಯಾನಗರ ಮುಖ್ಯ ರಸ್ತೆಯಲ್ಲಿ ವಿದ್ಯುತ್ ತಂತಿ ತುಂಡಾಗಿದೆ'
          : 'Live electric wire snapped near Vidyanagar Main Road',
      detectedLanguage: lang,
    };
  }
}

export abstract class IPiiBlurProcessor {
  abstract blurFacesAndPlates(storageKey: string): Promise<string>;
}

@Injectable()
export class MockPiiBlurProcessor extends IPiiBlurProcessor {
  async blurFacesAndPlates(storageKey: string): Promise<string> {
    return `${storageKey.replace(/^private\//, 'public-blurred/')}_blurred.jpg`;
  }
}

export abstract class IApnsAdapter {
  abstract sendLiveActivityUpdate(params: {
    apnsLiveActivityToken: string;
    trackingCode: string;
    status: string;
    slaDeadlineAt: string;
  }): Promise<void>;
}

@Injectable()
export class MockApnsAdapter extends IApnsAdapter {
  public readonly updates: {
    apnsLiveActivityToken: string;
    trackingCode: string;
    status: string;
    slaDeadlineAt: string;
  }[] = [];

  async sendLiveActivityUpdate(params: {
    apnsLiveActivityToken: string;
    trackingCode: string;
    status: string;
    slaDeadlineAt: string;
  }): Promise<void> {
    this.updates.push(params);
  }
}
