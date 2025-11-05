/**
 * Daily Analytics Service
 * Demonstrates database-first approach, aggregation, and optimization
 */

const { getPrisma } = require('../utils/prisma');

class DailyAnalyticsService {
  constructor() {
    this.prisma = getPrisma();
  }

  /**
   * Get daily metrics for a creator
   * Demonstrates: Database-first approach, efficient queries
   */
  async getCreatorDayMetrics(creator, date) {
    const startDate = new Date(date);
    startDate.setHours(0, 0, 0, 0);
    
    const endDate = new Date(date);
    endDate.setHours(23, 59, 59, 999);

    const metrics = {
      date: date.toISOString().split('T')[0],
      clicks: 0,
      conversions: 0,
      commissionableSales: 0,
      commissionEarned: 0,
      dataSource: 'DATABASE'
    };

    try {
      // DATABASE-FIRST: Get transactions from database
      const transactions = await this.prisma.impactTransaction.findMany({
        where: {
          creatorId: creator.id,
          transactionDate: {
            gte: startDate,
            lte: endDate
          },
          grossCommission: {
            gt: 0
          },
          status: {
            not: 'REVERSED'
          }
        }
      });

      if (transactions.length > 0) {
        // Aggregate sales and commissions from stored transactions
        metrics.commissionableSales = transactions.reduce(
          (sum, txn) => sum + Number(txn.saleAmount || 0),
          0
        );
        
        metrics.commissionEarned = transactions.reduce(
          (sum, txn) => sum + Number(txn.netCommission || 0),
          0
        );
        
        metrics.conversions = transactions.length;

        // Get clicks from ShortLink table
        const clicks = await this.prisma.shortLink.aggregate({
          where: {
            creatorId: creator.id,
            createdAt: {
              gte: startDate,
              lte: endDate
            }
          },
          _count: {
            id: true
          }
        });

        metrics.clicks = clicks._count.id || 0;
      } else {
        // Fallback: Check DailyAnalytics table
        const dailyData = await this.prisma.dailyAnalytics.findFirst({
          where: {
            creatorId: creator.id,
            date: {
              gte: startDate,
              lte: endDate
            }
          }
        });

        if (dailyData) {
          metrics.clicks = dailyData.clicks || 0;
          metrics.conversions = dailyData.conversions || 0;
          metrics.commissionableSales = Number(dailyData.commissionableSales || 0);
          metrics.commissionEarned = Number(dailyData.commissionEarned || 0);
        }
      }
    } catch (error) {
      console.error(`Error getting metrics for ${creator.email}:`, error.message);
      metrics.dataSource = 'ERROR';
    }

    return metrics;
  }

  /**
   * Collect daily analytics for all creators
   * Demonstrates: Batch processing, error handling
   */
  async collectDailyAnalytics(targetDate = null) {
    try {
      const date = targetDate || this.getYesterday();
      const dateStr = this.formatDate(date);

      console.log(`📊 [Daily Analytics] Starting collection for ${dateStr}`);

      // Get all active creators
      const creators = await this.prisma.creator.findMany({
        where: {
          isActive: true,
          applicationStatus: 'APPROVED'
        },
        select: {
          id: true,
          name: true,
          email: true,
          commissionRate: true
        }
      });

      console.log(`👥 [Daily Analytics] Processing ${creators.length} active creators`);

      const results = {
        date: dateStr,
        totalCreators: creators.length,
        successful: 0,
        failed: 0,
        errors: []
      };

      // Process creators in batches
      const batchSize = 5;
      for (let i = 0; i < creators.length; i += batchSize) {
        const batch = creators.slice(i, i + batchSize);

        const batchPromises = batch.map(creator =>
          this.collectCreatorDailyAnalytics(creator, date)
        );
        
        const batchResults = await Promise.all(batchPromises);

        batchResults.forEach(result => {
          if (result.success) {
            results.successful++;
          } else {
            results.failed++;
            results.errors.push(result.error);
          }
        });
      }

      console.log(`✅ [Daily Analytics] Completed: ${results.successful} successful, ${results.failed} failed`);

      return results;
    } catch (error) {
      console.error('❌ [Daily Analytics] Collection failed:', error.message);
      throw error;
    }
  }

  /**
   * Collect analytics for a single creator
   */
  async collectCreatorDailyAnalytics(creator, date) {
    try {
      const metrics = await this.getCreatorDayMetrics(creator, date);

      // Store in DailyAnalytics table
      await this.prisma.dailyAnalytics.upsert({
        where: {
          creatorId_date: {
            creatorId: creator.id,
            date: new Date(date.toISOString().split('T')[0])
          }
        },
        update: {
          clicks: metrics.clicks,
          conversions: metrics.conversions,
          commissionableSales: metrics.commissionableSales,
          commissionEarned: metrics.commissionEarned
        },
        create: {
          creatorId: creator.id,
          date: new Date(date.toISOString().split('T')[0]),
          clicks: metrics.clicks,
          conversions: metrics.conversions,
          commissionableSales: metrics.commissionableSales,
          commissionEarned: metrics.commissionEarned
        }
      });

      return { success: true, metrics };
    } catch (error) {
      console.error(`Error collecting analytics for ${creator.email}:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Helper: Get yesterday's date
   */
  getYesterday() {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday;
  }

  /**
   * Helper: Format date as YYYY-MM-DD
   */
  formatDate(date) {
    return date.toISOString().split('T')[0];
  }
}

module.exports = DailyAnalyticsService;

