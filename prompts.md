# Ready-to-Use Prompts for RailWatch MCP

1. **B2B Sales & Tech-Stack Monitoring**
   > "Call `get_vertical_details` for `tech-hiring-stack-alerts`, summarize the exact JSON diff fields returned when a company adds Snowflake or opens a Greenhouse role, and show me how to route that webhook into Clay."

2. **1688 Wholesale & E-Commerce Sourcing**
   > "Call `get_1688_sample_alerts` and `get_vertical_details` for `best-buy-open-box-drops`. Compare the price-drop fields and draft a filter for drops of 10% or more."

3. **Real Estate Rent-Drop Alerts**
   > "Call `search` with query `rent drops`, inspect the top matching monitor with `fetch`, and show me how to start a free 3-watch email monitor with `create_free_monitor`."

4. **Webhook Signature Debugging**
   > "Call `verify_webhook_signature` with my sample JSON body, `X-RailWatch-Signature` header, and test secret to confirm my raw-body HMAC-SHA256 verification matches RailWatch."
