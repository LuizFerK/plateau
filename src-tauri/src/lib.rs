use ignore::gitignore::{Gitignore, GitignoreBuilder};
use ignore::WalkBuilder;
use serde::Serialize;
use std::fs;
use std::path::Path;

const MAX_FILE_SIZE: u64 = 2 * 1024 * 1024;
const MAX_SEARCH_MATCHES: usize = 1000;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TreeNode {
    name: String,
    path: String,
    is_dir: bool,
    children: Vec<TreeNode>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatch {
    path: String,
    line: u64,
    text: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResults {
    matches: Vec<SearchMatch>,
    truncated: bool,
}

fn build_exclude_matcher(root: &Path, exclude: &[String]) -> Result<Gitignore, String> {
    let mut builder = GitignoreBuilder::new(root);
    for pattern in exclude {
        let trimmed = pattern.trim();
        if trimmed.is_empty() {
            continue;
        }
        builder
            .add_line(None, trimmed)
            .map_err(|e| format!("Invalid pattern \"{trimmed}\": {e}"))?;
    }
    builder.build().map_err(|e| e.to_string())
}

fn build_walker(root: &Path, exclude: &[String]) -> Result<ignore::Walk, String> {
    let matcher = build_exclude_matcher(root, exclude)?;
    let root_owned = root.to_path_buf();

    Ok(WalkBuilder::new(root)
        .hidden(false)
        .require_git(false)
        .filter_entry(move |entry| {
            if entry.file_name() == ".git" {
                return false;
            }
            let is_dir = entry.file_type().map(|t| t.is_dir()).unwrap_or(false);
            let rel = match entry.path().strip_prefix(&root_owned) {
                Ok(rel) => rel,
                Err(_) => return true,
            };
            !matcher.matched(rel, is_dir).is_ignore()
        })
        .build())
}

fn insert_node(nodes: &mut Vec<TreeNode>, parts: &[&str], node: TreeNode) {
    if parts.len() <= 1 {
        nodes.push(node);
        return;
    }
    if let Some(parent) = nodes
        .iter_mut()
        .find(|n| n.is_dir && n.name == parts[0])
    {
        insert_node(&mut parent.children, &parts[1..], node);
    }
}

fn sort_tree(nodes: &mut [TreeNode]) {
    nodes.sort_by(|a, b| {
        b.is_dir
            .cmp(&a.is_dir)
            .then(a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    for node in nodes.iter_mut() {
        sort_tree(&mut node.children);
    }
}

#[tauri::command]
fn read_dir_tree(root: String, exclude: Vec<String>) -> Result<Vec<TreeNode>, String> {
    let root_path = Path::new(&root);
    if !root_path.is_dir() {
        return Err(format!("Not a directory: {root}"));
    }

    let mut tree: Vec<TreeNode> = Vec::new();
    for entry in build_walker(root_path, &exclude)?.flatten() {
        if entry.depth() == 0 {
            continue;
        }
        let rel = entry
            .path()
            .strip_prefix(root_path)
            .map_err(|e| e.to_string())?;
        let parts: Vec<&str> = rel.iter().filter_map(|p| p.to_str()).collect();
        let node = TreeNode {
            name: entry.file_name().to_string_lossy().into_owned(),
            path: rel.to_string_lossy().into_owned(),
            is_dir: entry.file_type().map(|t| t.is_dir()).unwrap_or(false),
            children: Vec::new(),
        };
        insert_node(&mut tree, &parts, node);
    }

    sort_tree(&mut tree);
    Ok(tree)
}

fn is_word_char(c: char) -> bool {
    c.is_alphanumeric() || c == '_'
}

fn line_matches(line: &str, needle: &str, case_sensitive: bool, whole_word: bool) -> bool {
    let (hay, needle) = if case_sensitive {
        (line.to_string(), needle.to_string())
    } else {
        (line.to_lowercase(), needle.to_lowercase())
    };

    let mut offset = 0;
    while let Some(pos) = hay[offset..].find(&needle) {
        let start = offset + pos;
        let end = start + needle.len();
        if !whole_word {
            return true;
        }
        let before_ok = hay[..start].chars().next_back().map_or(true, |c| !is_word_char(c));
        let after_ok = hay[end..].chars().next().map_or(true, |c| !is_word_char(c));
        if before_ok && after_ok {
            return true;
        }
        offset = end;
    }
    false
}

fn clip_line(line: &str) -> String {
    if line.len() <= 500 {
        return line.to_string()
    }
    let mut end = 500;
    while !line.is_char_boundary(end) {
        end -= 1;
    }
    format!("{}…", &line[..end])
}

#[tauri::command]
fn search_project(
    root: String,
    query: String,
    case_sensitive: bool,
    whole_word: bool,
    exclude: Vec<String>,
) -> Result<SearchResults, String> {
    let root_path = Path::new(&root);
    if !root_path.is_dir() {
        return Err(format!("Not a directory: {root}"));
    }
    if query.is_empty() {
        return Ok(SearchResults { matches: Vec::new(), truncated: false });
    }

    let mut matches: Vec<SearchMatch> = Vec::new();
    let mut truncated = false;

    'outer: for entry in build_walker(root_path, &exclude)?.flatten() {
        if !entry.file_type().map(|t| t.is_file()).unwrap_or(false) {
            continue;
        }
        if entry.metadata().map(|m| m.len() > MAX_FILE_SIZE).unwrap_or(true) {
            continue;
        }
        let Ok(bytes) = fs::read(entry.path()) else { continue };
        if bytes.iter().take(8000).any(|b| *b == 0) {
            continue;
        }
        let content = String::from_utf8_lossy(&bytes);
        let rel = entry
            .path()
            .strip_prefix(root_path)
            .map_err(|e| e.to_string())?
            .to_string_lossy()
            .into_owned();

        for (index, line) in content.lines().enumerate() {
            if !line_matches(line, &query, case_sensitive, whole_word) {
                continue;
            }
            if matches.len() >= MAX_SEARCH_MATCHES {
                truncated = true;
                break 'outer;
            }
            matches.push(SearchMatch {
                path: rel.clone(),
                line: (index + 1) as u64,
                text: clip_line(line),
            });
        }
    }

    Ok(SearchResults { matches, truncated })
}

#[tauri::command]
fn read_file(root: String, path: String) -> Result<String, String> {
    let full_path = Path::new(&root).join(&path);
    let metadata = fs::metadata(&full_path).map_err(|e| e.to_string())?;
    if metadata.len() > MAX_FILE_SIZE {
        return Err("File is too large to preview".into());
    }

    let bytes = fs::read(&full_path).map_err(|e| e.to_string())?;
    if bytes.iter().take(8000).any(|b| *b == 0) {
        return Err("Binary file".into());
    }

    String::from_utf8(bytes).map_err(|_| "File is not valid UTF-8".into())
}

#[tauri::command]
fn write_file(path: String, contents: String) -> Result<(), String> {
    fs::write(&path, contents).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_dir_tree,
            search_project,
            read_file,
            write_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
