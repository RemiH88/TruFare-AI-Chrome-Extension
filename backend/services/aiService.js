const axios = require('axios');

class AIService {
  constructor() {
    this.anthropicApiKey = process.env.ANTHROPIC_API_KEY;
    this.apiUrl = 'https://api.anthropic.com/v1/messages';
    
    if (!this.anthropicApiKey) {
      console.warn('⚠️ ANTHROPIC_API_KEY not found in environment variables');
    }
  }

  // Basic fee comparison analysis
  async basicFeeComparison(userEvents, currentEvent) {
    try {
      // Calculate user's average fee percentage
      const userFeePercentages = userEvents
        .filter(event => event.base_price && event.total_price)
        .map(event => {
          const basePrice = event.base_price / 100; // Convert from cents
          const totalPrice = event.total_price / 100;
          return ((totalPrice - basePrice) / basePrice) * 100;
        });

      if (userFeePercentages.length === 0) {
        return {
          comparison: "No historical data",
          insight: "This is your first tracked event",
          category: this.getFeeCategory(currentEvent.fee_percentage)
        };
      }

      const averageFeePercentage = userFeePercentages.reduce((sum, pct) => sum + pct, 0) / userFeePercentages.length;
      const difference = currentEvent.fee_percentage - averageFeePercentage;
      
      let comparison;
      if (Math.abs(difference) < 1) {
        comparison = "Similar to your average";
      } else if (difference < 0) {
        comparison = `${Math.abs(difference).toFixed(1)}% below your average`;
      } else {
        comparison = `${difference.toFixed(1)}% above your average`;
      }

      return {
        comparison,
        userAverage: averageFeePercentage.toFixed(1),
        currentFee: currentEvent.fee_percentage.toFixed(1),
        insight: this.generateBasicInsight(difference),
        category: this.getFeeCategory(currentEvent.fee_percentage)
      };
    } catch (error) {
      console.error('Error in basicFeeComparison:', error);
      return {
        comparison: "Unable to compare",
        insight: "Analysis temporarily unavailable",
        category: this.getFeeCategory(currentEvent.fee_percentage)
      };
    }
  }

  // Simple value assessment
  async simpleValueAssessment(currentEvent, userHistory) {
    try {
      const feePercentage = currentEvent.fee_percentage;
      const platform = currentEvent.source_platform;
      
      // Platform-specific benchmarks (based on typical fee ranges)
      const platformBenchmarks = {
        'SeatGeek': { low: 12, medium: 18, high: 25 },
        'Ticketmaster': { low: 15, medium: 22, high: 30 },
        'StubHub': { low: 14, medium: 20, high: 28 },
        'default': { low: 13, medium: 20, high: 27 }
      };

      const benchmark = platformBenchmarks[platform] || platformBenchmarks.default;
      
      let assessment;
      let recommendation;

      if (feePercentage <= benchmark.low) {
        assessment = "Good deal";
        recommendation = "Low fees for this platform";
      } else if (feePercentage <= benchmark.medium) {
        assessment = "Fair fees";
        recommendation = "Average fees for this platform";
      } else if (feePercentage <= benchmark.high) {
        assessment = "High fees";
        recommendation = "Consider checking other platforms";
      } else {
        assessment = "Very high fees";
        recommendation = "Shop around for better deals";
      }

      return {
        assessment,
        recommendation,
        feeCategory: this.getFeeCategory(feePercentage),
        platformBenchmark: `${platform} typical range: ${benchmark.low}-${benchmark.medium}%`
      };
    } catch (error) {
      console.error('Error in simpleValueAssessment:', error);
      return {
        assessment: "Analysis unavailable",
        recommendation: "Unable to assess value",
        feeCategory: this.getFeeCategory(currentEvent.fee_percentage)
      };
    }
  }

  // Basic platform recommendations
  async basicRecommendations(currentEvent) {
    try {
      const platform = currentEvent.source_platform;
      const feePercentage = currentEvent.fee_percentage;
      
      const recommendations = [];
      
      // Fee-based recommendations
      if (feePercentage > 20) {
        recommendations.push({
          type: "platform_switch",
          message: "Consider checking SeatGeek - often has lower fees for similar events",
          priority: "high"
        });
      }
      
      if (feePercentage > 25) {
        recommendations.push({
          type: "timing",
          message: "High fees detected - prices sometimes drop closer to event date",
          priority: "medium"
        });
      }

      // Platform-specific recommendations
      if (platform === 'Ticketmaster' && feePercentage > 20) {
        recommendations.push({
          type: "alternative",
          message: "Try StubHub or SeatGeek for this event type",
          priority: "medium"
        });
      }

      if (recommendations.length === 0) {
        recommendations.push({
          type: "confirmation",
          message: "Good fee percentage for this platform",
          priority: "low"
        });
      }

      return {
        recommendations,
        summary: recommendations.length > 1 ? "Multiple savings opportunities found" : recommendations[0].message
      };
    } catch (error) {
      console.error('Error in basicRecommendations:', error);
      return {
        recommendations: [{
          type: "error",
          message: "Recommendations temporarily unavailable",
          priority: "low"
        }],
        summary: "Analysis temporarily unavailable"
      };
    }
  }

  // Enhanced AI interpretation using Anthropic Claude
  async enhancedInterpretation(eventData, userContext) {
    if (!this.anthropicApiKey) {
      // Fallback to basic analysis
      return this.fallbackAnalysis(eventData, userContext);
    }

    try {
      const prompt = this.buildInterpretationPrompt(eventData, userContext);
      
      const response = await axios.post(this.apiUrl, {
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 500,
        messages: [{
          role: "user",
          content: prompt
        }]
      }, {
        headers: {
          'Authorization': `Bearer ${this.anthropicApiKey}`,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        }
      });

      return this.parseClaudeResponse(response.data.content[0].text);
    } catch (error) {
      console.error('Error calling Anthropic Claude:', error);
      // Fallback to basic analysis on API error
      return this.fallbackAnalysis(eventData, userContext);
    }
  }

  // Build prompt for Claude
  buildInterpretationPrompt(eventData, userContext) {
    return `You are a ticket fee analysis expert. Analyze this ticket purchase and provide brief, actionable insights.

Event Data:
- Event: ${eventData.event_title}
- Venue: ${eventData.venue}
- Platform: ${eventData.source_platform}
- Base Price: $${(eventData.base_price / 100).toFixed(2)}
- Total Price: $${(eventData.total_price / 100).toFixed(2)}
- Fee Amount: $${((eventData.total_price - eventData.base_price) / 100).toFixed(2)}
- Fee Percentage: ${eventData.fee_percentage?.toFixed(1)}%

User Context:
- Previous Events: ${userContext.previousEvents?.length || 0}
- Average Fee Percentage: ${userContext.averageFeePercentage?.toFixed(1)}%
- Preferred Platforms: ${userContext.preferredPlatforms?.join(', ') || 'None'}

Provide a JSON response with:
{
  "insight": "Brief 1-2 sentence analysis",
  "assessment": "Good deal|Fair fees|High fees|Very high fees",
  "recommendation": "Short actionable advice",
  "comparison": "How this compares to user's history"
}

Keep it concise, helpful, and focused on actionable insights.`;
  }

  // Parse Claude's response
  parseClaudeResponse(responseText) {
    try {
      // Try to extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      // Fallback parsing if JSON not found
      return {
        insight: "AI analysis completed",
        assessment: "Analysis available",
        recommendation: "Review the provided insights",
        comparison: "Comparison with user history"
      };
    } catch (error) {
      console.error('Error parsing Claude response:', error);
      return this.fallbackAnalysis({}, {});
    }
  }

  // Fallback analysis when AI is unavailable
  fallbackAnalysis(eventData, userContext) {
    const feePercentage = eventData.fee_percentage || 0;
    
    return {
      insight: `Fee analysis: ${this.getFeeCategory(feePercentage)} category fees`,
      assessment: this.getBasicAssessment(feePercentage),
      recommendation: this.getBasicRecommendation(feePercentage),
      comparison: userContext.averageFeePercentage 
        ? `${feePercentage > userContext.averageFeePercentage ? 'Above' : 'Below'} your average`
        : "No comparison data available"
    };
  }

  // Helper functions
  getFeeCategory(feePercentage) {
    if (feePercentage < 15) return "Low";
    if (feePercentage < 25) return "Medium";
    return "High";
  }

  getBasicAssessment(feePercentage) {
    if (feePercentage < 15) return "Good deal";
    if (feePercentage < 25) return "Fair fees";
    return "High fees";
  }

  getBasicRecommendation(feePercentage) {
    if (feePercentage < 15) return "Good fee percentage for this type of event";
    if (feePercentage < 25) return "Consider comparing with other platforms";
    return "Shop around for better deals on other platforms";
  }

  generateBasicInsight(difference) {
    if (Math.abs(difference) < 1) {
      return "Consistent with your typical fee range";
    } else if (difference < -5) {
      return "Significantly better fees than your average";
    } else if (difference < 0) {
      return "Better fees than your typical purchases";
    } else if (difference < 5) {
      return "Slightly higher fees than your average";
    } else {
      return "Much higher fees than your typical purchases";
    }
  }
}

module.exports = new AIService(); 