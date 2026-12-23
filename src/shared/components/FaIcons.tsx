import React from 'react';

export interface FaIconProps {
  className?: string;
  size?: number | string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

export type RemixiconComponentType = React.FC<FaIconProps>;

const makeFa = (faClass: string): RemixiconComponentType => {
  const Icon: RemixiconComponentType = ({ className = '', size, ...rest }) => {
    const style = size ? { fontSize: typeof size === 'number' ? `${size}px` : size } : undefined;
    return (
      <i
        aria-hidden="true"
        style={style}
        className={`${faClass} inline-flex items-center justify-center leading-none ${className}`}
        {...rest}
      />
    );
  };
  return Icon;
};

export const RiAddLine = makeFa('fa-solid fa-plus');
export const RiArrowDownSLine = makeFa('fa-solid fa-chevron-down');
export const RiArrowLeftLine = makeFa('fa-solid fa-arrow-left');
export const RiArrowRightLine = makeFa('fa-solid fa-arrow-right');
export const RiArrowRightSLine = makeFa('fa-solid fa-chevron-right');
export const RiArrowRightUpLine = makeFa('fa-solid fa-arrow-up-right-from-square');
export const RiArrowUpSLine = makeFa('fa-solid fa-chevron-up');
export const RiBarChartBoxLine = makeFa('fa-solid fa-chart-column');
export const RiBarcodeLine = makeFa('fa-solid fa-barcode');
export const RiCalendarLine = makeFa('fa-regular fa-calendar');
export const RiCheckLine = makeFa('fa-solid fa-check');
export const RiCheckboxCircleLine = makeFa('fa-regular fa-circle-check');
export const RiCloseLine = makeFa('fa-solid fa-xmark');
export const RiComputerLine = makeFa('fa-solid fa-desktop');
export const RiContactsBook2Line = makeFa('fa-solid fa-address-book');
export const RiCustomerService2Line = makeFa('fa-solid fa-headset');
export const RiDashboardLine = makeFa('fa-solid fa-table-cells-large');
export const RiDatabase2Line = makeFa('fa-solid fa-database');
export const RiDeleteBinLine = makeFa('fa-regular fa-trash-can');
export const RiDownload2Line = makeFa('fa-solid fa-download');
export const RiEditLine = makeFa('fa-regular fa-pen-to-square');
export const RiEqualizerLine = makeFa('fa-solid fa-sliders');
export const RiErrorWarningLine = makeFa('fa-solid fa-circle-exclamation');
export const RiEyeLine = makeFa('fa-regular fa-eye');
export const RiEyeOffLine = makeFa('fa-regular fa-eye-slash');
export const RiFileList3Line = makeFa('fa-regular fa-file-lines');
export const RiFullscreenExitLine = makeFa('fa-solid fa-compress');
export const RiFullscreenLine = makeFa('fa-solid fa-expand');
export const RiGiftLine = makeFa('fa-solid fa-gift');
export const RiHistoryLine = makeFa('fa-solid fa-clock-rotate-left');
export const RiHome4Line = makeFa('fa-solid fa-house');
export const RiImageAddLine = makeFa('fa-regular fa-image');
export const RiInformationLine = makeFa('fa-solid fa-circle-info');
export const RiLockLine = makeFa('fa-solid fa-lock');
export const RiLogoutBoxRLine = makeFa('fa-solid fa-right-from-bracket');
export const RiMenuLine = makeFa('fa-solid fa-bars');
export const RiNotification3Line = makeFa('fa-regular fa-bell');
export const RiPlayLine = makeFa('fa-solid fa-play');
export const RiPrinterLine = makeFa('fa-solid fa-print');
export const RiRefreshLine = makeFa('fa-solid fa-arrows-rotate');
export const RiSaveLine = makeFa('fa-regular fa-floppy-disk');
export const RiSearchLine = makeFa('fa-solid fa-magnifying-glass');
export const RiSettings3Line = makeFa('fa-solid fa-gear');
export const RiShieldCheckLine = makeFa('fa-solid fa-shield-halved');
export const RiShieldUserLine = makeFa('fa-solid fa-user-shield');
export const RiShoppingBag3Line = makeFa('fa-solid fa-bag-shopping');
export const RiStore2Line = makeFa('fa-solid fa-store');
export const RiSubtractLine = makeFa('fa-solid fa-minus');
export const RiToolsLine = makeFa('fa-solid fa-screwdriver-wrench');
export const RiTruckLine = makeFa('fa-solid fa-truck');
export const RiUserLine = makeFa('fa-regular fa-user');
export const RiVipCrownFill = makeFa('fa-solid fa-crown');
export const RiVolumeMuteLine = makeFa('fa-solid fa-volume-xmark');
export const RiVolumeUpLine = makeFa('fa-solid fa-volume-high');
export const RiWallet3Line = makeFa('fa-solid fa-wallet');
export const RiWifiLine = makeFa('fa-solid fa-wifi');
export const RiWifiOffLine = makeFa('fa-solid fa-ban');
export const RiBuilding2Line = makeFa('fa-regular fa-building');
export const RiUser3Line = makeFa('fa-regular fa-user');
export const RiPercentLine = makeFa('fa-solid fa-percent');
export const RiCoupon3Line = makeFa('fa-solid fa-ticket');
export const RiMedalLine = makeFa('fa-solid fa-award');
export const RiMoneyRupeeCircleLine = makeFa('fa-solid fa-indian-rupee-sign');
export const RiAddCircleLine = makeFa('fa-solid fa-circle-plus');
export const RiBankLine = makeFa('fa-solid fa-building-columns');
export const RiPriceTag3Line = makeFa('fa-solid fa-tags');
export const RiPaletteLine = makeFa('fa-solid fa-palette');
export const RiRulerLine = makeFa('fa-solid fa-ruler-horizontal');
export const RiBox3Line = makeFa('fa-solid fa-box-open');
export const RiExchangeLine = makeFa('fa-solid fa-arrow-right-arrow-left');
export const RiClipboardCheckLine = makeFa('fa-solid fa-clipboard-check');
export const RiWhatsappLine = makeFa('fa-brands fa-whatsapp');
export const RiMailLine = makeFa('fa-regular fa-envelope');
export const RiWebhookLine = makeFa('fa-solid fa-code-branch');
export const RiLayersLine = makeFa('fa-solid fa-layer-group');
