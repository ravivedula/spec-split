import React, { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  Chip,
  Tooltip,
  Collapse,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  alpha,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import FolderIcon from '@mui/icons-material/Folder';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import ArticleIcon from '@mui/icons-material/Article';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import BlockIcon from '@mui/icons-material/Block';
import { SectionNode, Requirement } from '../types';

interface RequirementsTreeProps {
  tree: SectionNode[];
  selectedReqId: string | null;
  onSelectRequirement: (req: Requirement) => void;
}

function countRequirements(node: SectionNode): number {
  let count = node.requirements.length;
  for (const child of node.children) {
    count += countRequirements(child);
  }
  return count;
}

function filterTree(nodes: SectionNode[], query: string): SectionNode[] {
  if (!query) return nodes;
  const lower = query.toLowerCase();

  return nodes
    .map((node) => {
      const matchingReqs = node.requirements.filter(
        (r) =>
          r.req_id.toLowerCase().includes(lower) ||
          r.title.toLowerCase().includes(lower) ||
          r.description.toLowerCase().includes(lower)
      );
      const filteredChildren = filterTree(node.children, query);

      if (matchingReqs.length > 0 || filteredChildren.length > 0 || node.title.toLowerCase().includes(lower)) {
        return {
          ...node,
          requirements: matchingReqs.length > 0 ? matchingReqs : node.requirements,
          children: filteredChildren,
        };
      }
      return null;
    })
    .filter(Boolean) as SectionNode[];
}

interface SectionItemProps {
  node: SectionNode;
  depth: number;
  selectedReqId: string | null;
  onSelectRequirement: (req: Requirement) => void;
  defaultExpanded?: boolean;
}

function SectionItem({ node, depth, selectedReqId, onSelectRequirement, defaultExpanded }: SectionItemProps) {
  const [expanded, setExpanded] = useState(defaultExpanded ?? depth < 1);
  const reqCount = countRequirements(node);
  const hasChildren = node.children.length > 0 || node.requirements.length > 0;

  return (
    <>
      <ListItemButton
        onClick={() => setExpanded(!expanded)}
        sx={{
          pl: 2 + depth * 2,
          py: 0.5,
          opacity: node.is_hardware ? 1 : 0.5,
          borderLeft: depth > 0 ? '1px solid' : 'none',
          borderColor: 'divider',
          ml: depth > 0 ? `${depth * 16}px` : 0,
        }}
      >
        <ListItemIcon sx={{ minWidth: 32 }}>
          {!node.is_hardware ? (
            <BlockIcon fontSize="small" color="disabled" />
          ) : hasChildren ? (
            expanded ? <FolderOpenIcon fontSize="small" color="primary" /> : <FolderIcon fontSize="small" color="primary" />
          ) : (
            <FolderIcon fontSize="small" color="disabled" />
          )}
        </ListItemIcon>
        <ListItemText
          primary={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                {node.section_number && <span style={{ color: '#666', marginRight: 4 }}>{node.section_number}</span>}
                {node.title}
              </Typography>
              {reqCount > 0 && (
                <Chip label={reqCount} size="small" color="primary" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
              )}
            </Box>
          }
        />
        {hasChildren && (expanded ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />)}
      </ListItemButton>

      <Collapse in={expanded} timeout="auto" unmountOnExit>
        <List disablePadding>
          {node.requirements.map((req) => (
            <ListItemButton
              key={req.req_id}
              onClick={() => onSelectRequirement(req)}
              selected={selectedReqId === req.req_id}
              sx={{
                pl: 4 + depth * 2,
                py: 0.4,
                ml: `${(depth + 1) * 16}px`,
                borderLeft: '1px solid',
                borderColor: selectedReqId === req.req_id ? 'primary.main' : 'divider',
                bgcolor: selectedReqId === req.req_id ? (theme) => alpha(theme.palette.primary.main, 0.08) : 'transparent',
                '&:hover': {
                  bgcolor: (theme) => alpha(theme.palette.primary.main, 0.04),
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 28 }}>
                <ArticleIcon sx={{ fontSize: 16 }} color="secondary" />
              </ListItemIcon>
              <ListItemText
                primary={
                  <Tooltip title={req.description} placement="right" arrow>
                    <Box>
                      <Typography
                        variant="caption"
                        sx={{ color: 'primary.main', fontFamily: 'monospace', fontWeight: 700, mr: 1 }}
                      >
                        {req.req_id}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.primary', fontSize: '0.78rem' }}>
                        {req.title}
                      </Typography>
                    </Box>
                  </Tooltip>
                }
              />
            </ListItemButton>
          ))}
          {node.children.map((child) => (
            <SectionItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedReqId={selectedReqId}
              onSelectRequirement={onSelectRequirement}
              defaultExpanded={false}
            />
          ))}
        </List>
      </Collapse>
    </>
  );
}

export default function RequirementsTree({ tree, selectedReqId, onSelectRequirement }: RequirementsTreeProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTree = filterTree(tree, searchQuery);

  const totalReqs = tree.reduce((sum, node) => sum + countRequirements(node), 0);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, overflow: 'hidden' }}>
      <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider', flexShrink: 0 }}>
        <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>
          Requirements ({totalReqs})
        </Typography>
        <TextField
          size="small"
          fullWidth
          placeholder="Search requirements..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ '& .MuiOutlinedInput-root': { fontSize: '0.85rem' } }}
        />
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <List disablePadding dense>
          {filteredTree.map((node) => (
            <SectionItem
              key={node.id}
              node={node}
              depth={0}
              selectedReqId={selectedReqId}
              onSelectRequirement={onSelectRequirement}
              defaultExpanded={true}
            />
          ))}
        </List>
        {filteredTree.length === 0 && (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No requirements found
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
