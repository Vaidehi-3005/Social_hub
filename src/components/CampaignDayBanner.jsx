import { CAMPAIGN_STATUS_LABELS } from '../utils/constants';

export default function CampaignDayBanner({
  entries = [],
  includeClient = false,
}) {
  if (!entries || entries.length === 0) return null;

  return (
    <div className="campaign-day-banners" role="status" aria-label="Active ad campaigns">
      {entries.map((entry) => {
        const { campaign, badge, message, phase } = entry;
        const statusLabel =
          CAMPAIGN_STATUS_LABELS[campaign.status] || campaign.status;

        return (
          <div
            key={`${campaign.id}-${entry.dayNumber}`}
            className={`campaign-day-banner phase-${phase}`}
          >
            <div className="campaign-day-banner-left">
              <div className="campaign-day-banner-top">
                <span className="campaign-banner-ad-pill">Ad</span>
                {includeClient && campaign.clientName && (
                  <span className="admin-client-pill">
                    {campaign.clientName}
                  </span>
                )}
                <strong className="campaign-day-banner-title">
                  {campaign.title}
                </strong>
                {campaign.platform && (
                  <span className="campaign-banner-platform">
                    {campaign.platform}
                  </span>
                )}
              </div>
              <div className="campaign-day-banner-msg">{message}</div>
            </div>

            <div className="campaign-day-banner-right">
              <span className={`campaign-phase-pill phase-${phase}`}>
                {badge}
              </span>
              <span className="campaign-banner-status">
                <span className={`campaign-dot ${campaign.status}`} />
                {statusLabel}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
