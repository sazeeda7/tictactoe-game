local nk = require("nakama")

local M = {}

function M.on_matchmaker_matched(context, matches)
    nk.logger_info(string.format("Matchmaker matched %d players", #matches))
    
    local users = {}
    for _, match in ipairs(matches) do
        table.insert(users, {
            presence = match.presence,
            properties = match.properties
        })
        nk.logger_info(string.format("Matched user: %s", match.presence.user_id))
    end
    
    if #users < 2 then
        nk.logger_warn("Not enough users for a match")
        return nil
    end
    
    local moduleName = "tictactoe_match"
    local matchId = nk.match_create(moduleName, {})
    
    nk.logger_info(string.format("Created match with ID: %s", matchId))
    
    return {
        match_id = matchId,
        users = users
    }
end

function M.on_match_leave(context, matchId, presences)
    nk.logger_info(string.format("Users left match %s: %d presences", matchId, #presences))
end

function M.on_match_join(context, matchId, presences)
    nk.logger_info(string.format("Users joined match %s: %d presences", matchId, #presences))
end

nk.register_matchmaker_matched(M.on_matchmaker_matched)
nk.register_match_leave(M.on_match_leave)
nk.register_match_join(M.on_match_join)

return M
