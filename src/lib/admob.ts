import { AdMob, AdOptions, BannerAdOptions, BannerAdPosition, BannerAdSize, InterstitialAdOptions, RewardAdOptions, AdLoadInfo } from '@capacitor-community/admob';

const BANNER_ID = 'ca-app-pub-8347952847217732/7603137978';
const INTERSTITIAL_ID = 'ca-app-pub-8347952847217732/9600960369';
const REWARDED_ID = 'ca-app-pub-8347952847217732/5741606409';
const APP_OPEN_ID = 'ca-app-pub-8347952847217732/6206295828';

export async function initializeAdMob() {
  await AdMob.initialize({
    requestTrackingAuthorization: true,
    testingDevices: [],
    initializeForTesting: false,
  });
}

export async function showBanner() {
  const options: BannerAdOptions = {
    adId: BANNER_ID,
    adSize: BannerAdSize.ADAPTIVE_BANNER,
    position: BannerAdPosition.BOTTOM_CENTER,
    margin: 0,
  };
  await AdMob.showBanner(options);
}

export async function hideBanner() {
  await AdMob.removeBanner();
}

export async function showInterstitial() {
  const options: InterstitialAdOptions = {
    adId: INTERSTITIAL_ID,
  };
  await AdMob.prepareInterstitial(options);
  await AdMob.showInterstitial();
}

export async function showRewarded(onComplete: () => void) {
  const options: RewardAdOptions = {
    adId: REWARDED_ID,
  };
  
  await AdMob.prepareRewardVideoAd(options);
  
  const rewardListener = AdMob.addListener('onRewardedVideoAdReward', (reward) => {
    console.log('Reward received:', reward);
    onComplete();
    rewardListener.remove();
  });

  await AdMob.showRewardVideoAd();
}

export async function showAppOpenAd() {
  // App Open Ad implementation depends on the specific Capacitor plugin version support
  // If not directly supported in the community plugin, we usually focus on Interstitials
  console.log("App Open Ad requested");
}
